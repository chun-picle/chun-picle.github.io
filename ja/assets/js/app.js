/* ============================================================
 * 월령 · 화면 로직 (app.js)
 * ============================================================ */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var state = { gender: 'f', core: null, report: null, unlocked: false, concern: 'all', cal: null, calMonth: 1, calDay: null };

  var JA = window.WolryeongJA || {
    el: function (v) { return v; }, elYomi: function (v) { return v; },
    tenGod: function (v) { return v; }, stem: function (v) { return v; },
    branch: function (v) { return v; }, pillar: function (v) { return v; },
    animal: function (v) { return v; }, unsung: function (v) { return v; },
    strength: function (v) { return v; }, gyeok: function (v) { return v; },
    pos: function (v) { return v; }, sinsal: function (v) { return v; },
    relation: function (v) { return v; }, monthName: function (v) { return v; },
    kanji: function (v) { return v; }, t: function (v) { return v; }
  };

  /* 오행 표시 — JA가 없으면 한자(han)로 폴백 */
  function elHan(el, han) {
    var e = JA.el(el);
    return (e === el && han) ? han : e;
  }

  /* ---------- 무료 오픈 모드 ----------
     config.js의 freeOpen 한 줄로 유료 잠금과 무료 오픈을 갈아 끼운다.
     true면 결제·라이선스 키 없이 심층 리포트 전체를 처음부터 그린다. */
  function isFreeOpen() { return !!(window.CONFIG && window.CONFIG.freeOpen); }
  if (isFreeOpen() && document.documentElement) {
    document.documentElement.classList.add('is-free-open');
  }

  /* ---------- 전환 계측 (Vercel Web Analytics) ----------
     window.wolryeongTrack은 각 HTML <head>의 Analytics 스니펫이 정의한다.
     스크립트가 없거나(로컬·GitHub Pages) 무료 플랜에서 커스텀 이벤트가 막혀도
     조용히 지나가도록 try/catch로 감싼다. */
  function track(name, data) {
    try { if (typeof window.wolryeongTrack === 'function') window.wolryeongTrack(name, data); } catch (e) {}
  }

  /* ---------- 저장소 ---------- */
  var LS_KEY = 'wolryeong.v1';
  function store(obj) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(obj)); } catch (e) {}
  }
  function load() {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch (e) { return {}; }
  }

  /* ---------- 토스트 ---------- */
  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  /* ---------- 가격 표시 ---------- */
  /* config.js의 priceLabel(단독 판매가)·priceNote(가격 표기 문구)를 잠금 영역과 결제 모달에 반영한다.
     정가 취소선·할인율 배지는 2026-12-12 제거(景品表示法 이중가격 표기 대응). */
  function setPriceText(id, value, hideWhenEmpty) {
    var el = $(id);
    if (!el) return;
    el.textContent = value || '';
    if (hideWhenEmpty) el.style.display = value ? '' : 'none';
  }
  function applyPrice() {
    var c = window.CONFIG || {};
    var now = c.priceLabel || '';
    var note = c.priceNote || '';

    setPriceText('modalPrice', now);
    setPriceText('unlockBtnPrice', now);
    setPriceText('modalAnchor', c.anchorLabel || '');
    setPriceText('modalPriceNote', note, true);
    setPriceText('lockPriceTag', note, true);
    setPriceText('lockPriceNow', now, true);

    var gm = $('gumroadBtnPrice');
    if (gm) gm.textContent = now ? '(' + now + ')' : '';
  }

  /* ---------- 성별 토글 ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.seg[data-gender]'), function (b) {
    b.addEventListener('click', function () {
      Array.prototype.forEach.call(document.querySelectorAll('.seg[data-gender]'), function (x) {
        x.classList.remove('is-on'); x.setAttribute('aria-checked', 'false');
      });
      b.classList.add('is-on');
      b.setAttribute('aria-checked', 'true');
      state.gender = b.getAttribute('data-gender');
      /* 성별에 따라 사주가가 갈린다 — 웹툰 컷·티저 얼굴·본문 말풍선 */
      if (window.WolryeongTeller) window.WolryeongTeller.apply(state.gender);
      if (state.report && window.WolryeongTeller) window.WolryeongTeller.fillSolo(state.report);
      track('gender_select', { gender: state.gender });
    });
  });

  /* ---------- 시각 모름 ---------- */
  var timeUnknown = $('timeUnknown'), timeInput = $('birthTime');
  timeUnknown.addEventListener('change', function () {
    timeInput.disabled = timeUnknown.checked;
    timeInput.style.opacity = timeUnknown.checked ? '.4' : '1';
  });
  timeInput.addEventListener('input', function () {
    if (timeInput.value && timeUnknown.checked) {
      timeUnknown.checked = false;
      timeInput.disabled = false;
      timeInput.style.opacity = '1';
    }
  });

  /* ---------- 렌더 ---------- */
  function elColor(el) { return (window.CONTENT.ELEMENT_INFO[el] || {}).color || '#999'; }

  function fmtBirth(core) {
    var i = core.input;
    var s = i.year + '.' + pad(i.month) + '.' + pad(i.day);
    s += i.timeUnknown ? '生まれ・出生時刻不明' : ' ' + pad(i.hour) + ':' + pad(i.minute);
    s += i.gender === 'm' ? '・男性' : '・女性';
    return s;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function renderPillars(core) {
    var p = core.pillarName;
    var order = [];
    if (p.hour) order.push({ key: 'hour', label: '時柱', cls: '' });
    order.push({ key: 'day', label: '日柱', cls: 'is-day' });
    order.push({ key: 'month', label: '月柱', cls: '' });
    order.push({ key: 'year', label: '年柱', cls: '' });

    var html = order.map(function (o) {
      var pl = p[o.key];
      var ssGan = pl.sipsungGan === '일간' ? '私' : JA.tenGod(pl.sipsungGan);
      return '<div class="pillar ' + o.cls + '">' +
        '<p class="pillar-head">' + o.label + '</p>' +
        '<p class="pillar-ss">' + ssGan + '</p>' +
        '<p class="pillar-char">' + pl.ganHan + '</p>' +
        '<p class="pillar-char">' + pl.jiHan + '</p>' +
        '<p class="pillar-ss">' + JA.tenGod(pl.sipsungJi) + '</p>' +
        '<p class="pillar-el"><i class="el-dot" style="background:' + elColor(pl.elGan) + '"></i>' + JA.el(pl.elGan) +
        '<i class="el-dot" style="background:' + elColor(pl.elJi) + '; margin-left:5px"></i>' + JA.el(pl.elJi) + '</p>' +
        '</div>';
    }).join('');

    var wrap = $('pillars');
    wrap.className = 'pillars' + (p.hour ? '' : ' three');
    wrap.innerHTML = html;

    var note = '漢字の上下の小さな文字は、私（日干）を基準に見たその文字の気の名前（十神）です。';
    if (core.input.dstFixed) note += core.notes.join(' ') + ' ';
    if (!p.hour) note += '出生時刻が分からないため、時柱を除く6文字で計算しました。';
    $('pillarNote').textContent = note;
  }

  function renderElements(rep) {
    var max = Math.max.apply(null, rep.elements.map(function (e) { return e.count; }));
    var html = rep.elements.map(function (e) {
      var pct = e.pct;
      var w = max ? Math.round(e.count / max * 100) : 0;
      return '<div class="el-row">' +
        '<span class="el-name">' + JA.el(e.el) + '</span>' +
        '<span class="el-track"><i class="el-fill" data-w="' + w + '" style="background:' + e.color + ';opacity:' + (e.count ? '.85' : '0') + '"></i></span>' +
        '<span class="el-val">' + pct + '%</span>' +
        '</div>';
    }).join('');
    $('elements').innerHTML = html;
    requestAnimationFrame(function () {
      Array.prototype.forEach.call(document.querySelectorAll('.el-fill'), function (f) {
        f.style.width = f.getAttribute('data-w') + '%';
      });
    });
    $('balanceTitle').textContent = rep.balance.title;
    $('balanceBody').textContent = rep.balance.body;
  }

  function renderFree(rep, core) {
    var p = core.pillarName;
    $('resultEyebrow').textContent = 'あなたの四柱推命の八文字・2027年 丁未年';
    $('resultTitle').textContent = JA.pillar(p.day.name) + '日柱・' + JA.t(rep.dayMaster.name);
    $('resultSub').textContent = fmtBirth(core);
    $('iljuKey').innerHTML = rep.ilju.key.map(function (k) { return '<span>' + k + '</span>'; }).join('');
    $('iljuTitle').textContent = JA.pillar(p.day.name) + '日柱 — ' + JA.t(rep.ilju.title);
    $('iljuBody').textContent = rep.ilju.body;
    $('dmName').textContent = JA.t(rep.dayMaster.name);
    $('dmSub').textContent = rep.dayMaster.sub;
    $('dmBody').textContent = rep.dayMaster.b;

    $('yearLine').textContent = rep.y2027.title;
    /* 일본어 본문은 이미 「。」で終わるので、英文式のピリオドを足さず末尾の句点を1つに整える。 */
    var lead = String(rep.y2027.body || '').trim();
    if (lead) lead = lead.replace(/[。．.]+$/, '') + '。';
    $('yearLead').textContent = lead;
  }

  /* ---------- 무료 1인 진단 (v2 S1) ---------- */
  /* 일주·오행·용신 요약, 오늘의 운세 1줄, 2027 키워드 1개만 화면에 올린다.
     월별·대운·재물 상세는 무료 범위 밖이므로 여기서 건드리지 않는다. */
  function renderFreeReading(core) {
    if (!$('frIlju') || !window.Gunghap) return;
    var fr = window.Gunghap.freeReading(core);
    $('frIlju').textContent = fr.ilju;
    $('frBalance').textContent = fr.balanceText;
    $('frYongsin').textContent = fr.yongsinText;
    $('frToday').textContent = fr.todayText;
    $('frKeyword').textContent = fr.keyword2027;
  }

  /* 문구는 전부 GUNGHAP_CONTENT.funnel에서 가져온다 (코드에 하드코딩하지 않는다). */
  function funnelCopy() {
    var K = window.GUNGHAP_CONTENT || {};
    return K.funnel || {};
  }

  function applyFunnelCopy() {
    var FR = funnelCopy().freeReading || {};
    var labels = FR.labels || {};
    if ($('frTitle')) $('frTitle').textContent = FR.title || '';
    if ($('frTodayLabel')) $('frTodayLabel').textContent = labels.today || '';
    if ($('frKeywordLabel')) $('frKeywordLabel').textContent = labels.keyword || '';
    if ($('gateAText')) $('gateAText').textContent = FR.gateAText || '';
    if ($('gateABtn')) $('gateABtn').textContent = FR.gateABtn || '';
    if ($('soloReportLink')) $('soloReportLink').textContent = FR.soloLink || '';
    /* 무료 오픈 중에는 금액이 붙은 링크 문구를 쓰지 않는다 */
    if ($('soloReportLink') && isFreeOpen()) $('soloReportLink').textContent = '深層レポート全体を見る — 今だけ無料';
  }
  document.addEventListener('DOMContentLoaded', function () {
    applyFunnelCopy();
    /* 저장된 입력으로 이미 결과를 그린 경우(스크립트 순서상 GUNGHAP_CONTENT가 늦게 온다) 다시 채운다 */
    if (state.core) { renderFreeReading(state.core); renderSoloShare(); }
  });

  function monthLabel(m) {
    return m.no + '月（' + JA.monthName(m.label + '월') + '）';
  }

  var KIND_NAME = { bi: '比劫', in: '印星', sik: '食傷', jae: '財星', gwan: '官星' };

  /* ---------- 신강/신약 · 용신 ---------- */
  function renderStrength(rep) {
    if (!$('strengthLabel')) return;
    var st = rep.strength, ys = rep.yongsin;

    $('strengthLabel').textContent = JA.strength(st.label);
    $('strengthSub').textContent = st.levelText;
    $('strengthPct').textContent = '私を助ける力 ' + st.ratio + '%';
    $('strengthDrain').textContent = '抜けていく力 ' + (100 - st.ratio) + '%';
    $('strengthFill').style.width = st.ratio + '%';

    var flags = [
      { on: st.deukryeong, k: '生まれた月', v: st.deukryeong ? '力を受ける' : '力を受けない' },
      { on: st.deukji, k: '私の場所', v: st.deukji ? '力を受ける' : '力を受けない' },
      { on: st.deukse, k: '周りの力', v: st.deukse ? '十分' : '不足' }
    ];
    $('strengthFlags').innerHTML = flags.map(function (f) {
      return '<span class="flag ' + (f.on ? 'is-on' : '') + '"><b>' + f.k + '</b>' + f.v + '</span>';
    }).join('');

    $('strengthBody').textContent = st.body;

    $('strengthTable').innerHTML = st.detail.map(function (d) {
      var on = d.kind === 'bi' || d.kind === 'in';
      return '<div class="st-row ' + (on ? 'is-support' : '') + '">' +
        '<span>' + JA.pos(d.name) + '</span><span>' + JA.el(d.el) + '</span>' +
        '<span>' + KIND_NAME[d.kind] + '</span><span>' + d.points + '点</span></div>';
    }).join('') +
      '<p class="note">八文字に点数をつけた表です。生まれた月の下の文字30点・私の場所（日支）15点・生まれた月の上の文字15点・時刻の上の文字11点・生まれた年の下の文字10点・時刻の下の文字10点・生まれた年の上の文字9点（合計100）で重みづけし、私を助ける気（比劫1.0・印星0.95）と抜けていく気（食傷0.9・財星1.0・官星1.15）の強さを掛けて足します。</p>';

    var ysList = [
      { k: '用神・いちばん力になる気', el: ys.yongEl, han: ys.yongHan, cls: 'is-yong' },
      { k: '喜神・用神を助ける気', el: ys.huiEl, han: ys.huiHan, cls: 'is-hui' },
      { k: '忌神・減らすとよい気', el: ys.giEl, han: ys.giHan, cls: 'is-gi' }
    ];
    $('yongsinGrid').innerHTML = ysList.map(function (x) {
      var info = window.CONTENT.ELEMENT_INFO[x.el];
      return '<div class="ys-card ' + x.cls + '">' +
        '<p class="ys-k">' + x.k + '</p>' +
        '<p class="ys-el"><i style="background:' + info.color + '"></i>' + elHan(x.el, x.han) + '</p>' +
        '<p class="ys-n">' + JA.t(info.key) + '</p></div>';
    }).join('');
    $('yongsinBody').textContent = ys.reason;

    var rx = ys.rx;
    $('rxTitle').textContent = '足りない気を補う — ' + elHan(ys.yongEl, ys.yongHan) + 'の気を味方にする方法';
    var rows = [
      { k: '色', v: rx.color },
      { k: '方位', v: rx.dir },
      { k: '業種・仕事', v: rx.industry },
      { k: '生活ルーティン', v: rx.routine },
      { k: '避けるパターン', v: rx.avoid }
    ];
    $('rxGrid').innerHTML = rows.map(function (r) {
      return '<div class="rx-row"><span class="rx-k">' + r.k + '</span><span class="rx-v">' + r.v + '</span></div>';
    }).join('');
    $('rxNote').textContent = '反対に、' + elHan(ys.giEl, ys.giHan) + 'の気（忌神）は減らすほどよくなります。' +
      ys.giRx.nature + 'の側へ流れる習慣 — ' + ys.giRx.avoid + ' — をまず整理してください。';
  }

  /* ---------- 대운 ---------- */
  function renderDaeun(rep) {
    if (!$('daeunStrip')) return;
    var d = rep.daeun;
    $('daeunMeta').textContent = JA.t(d.whoText) + '・' + JA.t(d.directionText) +
      ' — 10年の運が始まる年齢（大運数）' + d.startAge + '歳・今は満' + d.age + '歳';
    $('daeunStrip').innerHTML = d.list.map(function (x, i) {
      var now = i === d.currentIndex;
      return '<div class="daeun-cell tone-' + x.tone + (now ? ' is-now' : '') + '">' +
        '<p class="dc-age">' + x.startAge + '–' + x.endAge + '歳</p>' +
        '<p class="dc-char">' + JA.pillar(x.label) + '</p>' +
        '<p class="dc-ss">' + JA.tenGod(x.ganSS) + '・' + JA.tenGod(x.jiSS) + '</p>' +
        '<p class="dc-year">' + x.startYear + '年〜</p>' +
        (now ? '<span class="dc-now">今</span>' : '') +
        '</div>';
    }).join('');
    $('daeunNote').textContent = JA.t(d.directionReason) + ' 大運は10年ごとに変わる大きな流れで、表の年齢は満年齢基準です。開始年は生まれた年に大運数を足して表示し、横にめくると八つの区間すべてを見られます。';
    $('daeunHead').textContent = d.head;
    $('daeunBody').textContent = d.body;
    $('daeun2027').textContent = d.with2027;
  }

  /* ---------- 4대 영역 ---------- */
  function renderDomains(rep) {
    if (!$('domainGrid')) return;
    var lastGroup = null;
    $('domainGrid').innerHTML = rep.domains.list.map(function (dm) {
      var groupLabel = '';
      if (dm.group && dm.group !== lastGroup) {
        lastGroup = dm.group;
        groupLabel = '<p class="domain-group-label">' +
          (dm.group === 'life' ? 'ニャンドサの一般運勢30' : 'ヤンドサのお金の福70') + '</p>';
      }
      var who = dm.who === 'nyang'
        ? { name: 'ニャンドサ', face: 'assets/img/face-f.jpg?v=20261212i' }
        : { name: 'ヤンドサ', face: 'assets/img/face-m.jpg?v=20261212i' };
      var bubble = dm.line
        ? '<div class="dm-bubble"><span class="tb-face"><img src="' + who.face + '" alt="" width="30" height="30"></span>' +
          '<div class="dm-bubble-text"><p class="dm-bubble-name">' + who.name + '</p>' +
          '<p class="dm-bubble-line">' + dm.line + '</p></div></div>'
        : '';
      var bullets = dm.bullets.map(function (b) {
        return '<div class="dm-row"><span class="dm-k">' + b.k + '</span><span class="dm-v">' + b.v + '</span></div>';
      }).join('');
      var extra = '';
      var feng = '';
      if (dm.fengshui) {
        feng = '<div class="divider"></div>' +
          '<p class="mini-label">' + dm.fengshui.title + '</p>' +
          '<p class="body-text dim fs-lead">' + dm.fengshui.lead + '</p>' +
          '<div class="fs-rows">' + dm.fengshui.rows.map(function (r) {
            if (r.zones) {
              return '<div class="dm-row fs-area"><span class="dm-k">' + r.k + '</span>' +
                '<div class="fs-zones">' + r.zones.map(function (z) {
                  return '<div class="fs-zone"><b>' + z.zone + '</b><span>' + z.picks + '</span></div>';
                }).join('') + '</div></div>';
            }
            return '<div class="dm-row"><span class="dm-k">' + r.k + '</span><span class="dm-v">' + r.v + '</span></div>';
          }).join('') + '</div>' +
          '<p class="fs-note">' + dm.fengshui.note + '</p>';
      }
      if (dm.seasons) {
        extra = '<div class="divider"></div><p class="mini-label">季節別の注意ルーティン</p><div class="season-list">' +
          dm.seasons.map(function (s) {
            return '<div class="season-row"><b>' + s.q + '</b><span>' + s.v + '</span></div>';
          }).join('') + '</div>';
      }
      return groupLabel + '<div class="card plain domain-card">' +
        '<div class="dm-head"><span class="dm-mark">' + dm.mark + '</span>' +
        '<div><p class="dm-title">' + dm.title + '</p><p class="dm-lead">' + dm.head + '</p></div></div>' + bubble +
        '<p class="body-text">' + dm.body + '</p>' +
        '<div class="divider"></div>' + bullets + feng + extra + '</div>';
    }).join('');
  }

  /* ---------- 돈 새는 구멍 & 보완 전략 ---------- */
  function renderLeakFix(rep) {
    if (!$('leakGrid') || !rep.leakFix) return;
    var lf = rep.leakFix;
    $('leakLead').textContent = lf.lead;
    $('leakGrid').innerHTML = lf.leaks.map(function (x) {
      return '<div class="leak-card"><p class="leak-title">' + x.title + '</p>' +
        '<p class="leak-body">' + x.leak + '</p></div>';
    }).join('') +
      '<div class="leak-card is-contract"><p class="leak-title">2027年の契約・名義リスク</p>' +
      '<p class="leak-body">' + lf.contract + '</p></div>';

    $('fixGrid').innerHTML = lf.fixes.map(function (f) {
      return '<div class="fix-row"><span class="fix-k">' + f.k + '</span><span class="fix-v">' + f.v + '</span></div>';
    }).join('');
  }

  /* ---------- 분기 로드맵 ---------- */
  function renderQuarters(rep) {
    if (!$('quarterGrid')) return;
    $('quarterGrid').innerHTML = rep.quarters.map(function (q) {
      var first = q.months[0].no, last = q.months[q.months.length - 1].no;
      var pct = Math.max(8, Math.min(100, (q.avg + 2) / 6 * 100));
      var qcls = { '공격': 'attack', '수확': 'harvest', '정비': 'tidy', '방어': 'defend' }[q.label] || 'tidy';
      var qlabel = { '공격': '攻め', '수확': '収穫', '정비': '整備', '방어': '守り' }[q.label] || JA.t(q.label);
      return '<div class="quarter-card q-' + qcls + '">' +
        '<p class="q-key">' + q.key + '・' + first + '〜' + last + '月</p>' +
        '<p class="q-label">' + qlabel + '</p>' +
        '<p class="q-head">' + q.head + '</p>' +
        '<div class="q-bar"><i style="width:' + pct + '%"></i></div>' +
        '<p class="q-avg">平均 ' + q.avg + '点</p>' +
        '<p class="q-body">' + q.body + '</p>' +
        '</div>';
    }).join('');
  }

  /* ---------- 원국 정밀 해부 ---------- */
  function renderWonguk(rep) {
    var w = rep.wonguk;
    if (!w || !$('wongukTable')) return;
    var rows = w.rows;

    $('wongukLead').textContent =
      '八文字を四つの柱（年・月・日・時）に分け、柱ごとに上の文字（天干）・下の文字（地支）とその中に隠れた文字（蔵干）、気の段階（十二運）、空いている場所（空亡）まで広げます。' +
      '下の文字は表の文字より内側を多く含むため、実際の性格と運の土台は、その中に隠れた文字から現れます。';

    var table = $('wongukTable');
    table.className = 'wk-table' + (rows.length === 3 ? ' three' : '');

    var html = '<div class="wk-cell wk-head wk-corner">区分</div>' + rows.map(function (r) {
      return '<div class="wk-cell wk-head' + (r.key === 'day' ? ' is-day' : '') + '">' +
        '<b>' + JA.pos(r.label) + '</b><span>' + JA.t(r.palace) + '</span></div>';
    }).join('');

    function line(label, fn) {
      return '<div class="wk-cell wk-rowhead">' + label + '</div>' + rows.map(function (r) {
        return '<div class="wk-cell' + (r.key === 'day' ? ' is-day' : '') + '">' + fn(r) + '</div>';
      }).join('');
    }

    html += line('天干', function (r) {
      return '<p class="wk-char">' + r.ganHan + '</p>' +
        '<p class="wk-ko">' + JA.el(r.ganEl) + '</p>' +
        '<p class="wk-ss">' + (r.key === 'day' ? '日干' : JA.tenGod(r.ganSS)) + '</p>';
    });
    html += line('地支', function (r) {
      return '<p class="wk-char">' + r.jiHan + '</p>' +
        '<p class="wk-ko">' + JA.el(r.jiEl) + '</p>' +
        '<p class="wk-ss">' + JA.tenGod(r.jiSS) + '</p>';
    });
    html += line('隠れた文字', function (r) {
      return '<div class="wk-hidden">' + r.hidden.map(function (h) {
        return '<p><span class="wkh-role">' +
          ({ '초': '初気', '중': '中気', '정': '正気' }[h.roleKey] || JA.t(h.role)) +
          '</span><b>' + JA.kanji(h.han) + '</b>' +
          '<span class="wkh-ss">' + JA.tenGod(h.ss) + '</span></p>';
      }).join('') + '</div>';
    });
    html += line('気の段階', function (r) {
      return '<p class="wk-us">' + JA.unsung(r.unsung.name) + '</p>';
    });
    html += line('空亡', function (r) {
      var tags = [];
      if (r.gongmang) tags.push('<span class="wk-gm">日柱</span>');
      if (r.gongmangYear) tags.push('<span class="wk-gm is-year">年柱</span>');
      return tags.length ? tags.join('') : '<span class="wk-none">–</span>';
    });
    table.innerHTML = html;

    var y = w.year2027, gm = w.gongmang;
    $('wonguk2027').innerHTML =
      '<p class="mini-label">2027年、私の気はどの段階か（十二運）</p>' +
      '<p class="wk-2027-head">' + JA.unsung(y.unsung.name) + ' — ' + JA.t(y.unsungShort) + '</p>' +
      '<p class="body-text">' + y.unsungBody + '</p>' +
      '<div class="divider"></div>' +
      '<p class="mini-label">空亡（空いている場所）を見る</p>' +
      '<div class="gm-box">' +
      '<p class="gm-line"><b>日柱基準</b> ' + JA.t(gm.dayText) + ' — ' +
      (gm.pillars.length ? gm.pillars.map(function (x) { return JA.pos(x); }).join('・') + 'が空亡に入ります' : '該当する柱なし') + '</p>' +
      '<p class="gm-line"><b>年柱基準</b> ' + JA.t(gm.yearText) + ' — ' +
      (gm.yearPillars.length ? gm.yearPillars.map(function (x) { return JA.pos(x); }).join('・') + 'が空亡に入ります' : '該当する柱なし') + '</p>' +
      '<p class="gm-note">' + y.note + '</p>' +
      '</div>';
  }

  function renderGyeok(rep) {
    var w = rep.wonguk;
    if (!w || !$('gyeokName')) return;
    $('gyeokName').textContent = JA.gyeok(w.gyeok.name);
    $('gyeokHead').textContent = w.gyeok.head;
    $('gyeokBody').textContent = w.gyeok.body;

    $('patternList').innerHTML = w.patterns.map(function (p) {
      return '<div class="pat-row"><p class="pat-name">' + JA.t(p.name) + '<span>' + JA.t(p.head) + '</span></p>' +
        '<p class="pat-body">' + p.body + '</p></div>';
    }).join('');

    $('natureGrid').innerHTML = [w.outer, w.inner].map(function (n, i) {
      return '<div class="nature-card' + (i ? ' is-inner' : '') + '">' +
        '<p class="nature-head">' + n.head + '</p>' +
        '<p class="body-text">' + n.body + '</p></div>';
    }).join('');

    $('palaceGrid').innerHTML = w.palaces.map(function (p) {
      return '<div class="card plain palace-card">' +
        '<div class="palace-top"><p class="palace-key">' + p.title + '</p>' +
        '<span class="palace-range">' + p.range + '</span></div>' +
        '<p class="palace-head">' + p.head + '</p>' +
        '<p class="body-text">' + p.body + '</p></div>';
    }).join('');
  }

  function renderRelations(rep) {
    var w = rep.wonguk;
    if (!w || !$('relList')) return;
    var badge = {
      충: 'is-chung', 천간충: 'is-chung', 형: 'is-hyung', 파: 'is-pa', 해: 'is-hae',
      원진: 'is-wonjin', 합: 'is-hap', 천간합: 'is-hap', 삼합: 'is-hap',
      반합: 'is-hap', 방합: 'is-hap', 반방: 'is-hap'
    };

    $('relList').innerHTML = w.relations.length ? w.relations.map(function (r) {
      return '<div class="rel-row">' +
        '<span class="rel-badge ' + (badge[r.type] || '') + '">' +
        ({ '충': '沖', '천간충': '天干沖', '형': '刑', '파': '破', '해': '害', '원진': '怨嗔',
           '합': '合', '천간합': '天干合', '삼합': '三合', '반합': '半合', '방합': '方合', '반방': '半方' }[r.type] ||
          JA.relation(r.type, r.type)) + '</span>' +
        '<div class="rel-main"><p class="rel-name">' + JA.relation(r.name, r.type) +
        (r.adjacent === false ? '<span class="rel-far">柱が離れている</span>' : '') + '</p>' +
        '<p class="rel-body">' + r.body + '</p></div></div>';
    }).join('')
      : '<p class="body-text">命式の中で、はっきり成立した合・沖・刑・破・害はありません。柱同士が干渉し合わないため、外の出来事より自分の選択で盤面が分かれる四柱推命です。</p>';

    $('relNote').textContent =
      '合・沖・刑・破・害は、文字同士が引き合ったりぶつかったりする五つの関係です。上の文字（天干）の合・沖は隣り合う柱同士で成立し、下の文字（地支）の関係は距離が遠いほど力が弱まります。' +
      '10年の運や毎年入ってくる運がここに触れると、ここで捉えた関係が実際の出来事として再び揺れます。';

    $('sinsalGrid').innerHTML = w.sinsal.length ? w.sinsal.map(function (s) {
      var kindText = s.kind === 'good' ? '貴人' : s.kind === 'caution' ? '注意' : '特性';
      return '<div class="sinsal-card is-' + s.kind + '">' +
        '<div class="sinsal-top"><p class="sinsal-name">' + JA.sinsal(s.name) +
        '</p><span class="sinsal-kind">' + kindText + '</span></div>' +
        '<p class="sinsal-pillars">' +
        s.base.split('·').map(function (x) { return JA.pos(x.trim()); }).join('・') + '・' +
        s.pillars.map(function (x) { return JA.pos(x); }).join('・') + '</p>' +
        '<p class="sinsal-head">' + s.head + '</p>' +
        '<p class="sinsal-body">' + s.body + '</p></div>';
    }).join('')
      : '<p class="body-text">命式にはっきりかかった神殺はありません。神殺は強調点にすぎないため、ないからといって人生の肌理が空っぽなわけではありません。</p>';

    $('sinsalNote').textContent =
      '神殺は四柱推命の骨格（五行・格局）を変えず、色を添える要素です。ここでは命式に実際に文字があるものだけを選びました。';
  }

  function renderPremium(rep) {
    renderStrength(rep);
    renderWonguk(rep);
    renderGyeok(rep);
    renderRelations(rep);
    renderDaeun(rep);
    renderConcern(rep);
    renderDomains(rep);
    renderLeakFix(rep);
    renderQuarters(rep);
    renderCalendar(rep);
    renderPrintDoc();

    $('attackList').textContent = rep.wealth.attack.length
      ? rep.wealth.attack.map(function (m) { return monthLabel(m) + ' ' + m.range; }).join(' · ')
      : 'はっきりした攻めの区間はありません。この年は稼ぐより守る側が残ります。';
    $('defendList').textContent = rep.wealth.defend.length
      ? rep.wealth.defend.map(function (m) { return monthLabel(m) + ' ' + m.range; }).join(' · ')
      : '大きな危険区間はありません。ただし大きな支出は、もう一度確認してください。';

    if (rep.wealth.best) {
      var b = rep.wealth.best;
      $('bestMonthNote').textContent = 'いちばん力がのる月は' + b.no + '月（' + JA.monthName(b.label + '월') + '、' + b.range + '）です。' +
        '契約・単価交渉・営業のように結果が残る仕事は、この月に寄せるほうがよいでしょう。反対に、' +
        (rep.wealth.defend.length ? rep.wealth.defend[0].no + '月のように押さえられる月には、新しい支払いや新しい約束を作らないでください。' : '押さえられる月には、大きな決定を後回しにしてください。');
    }

    $('months').innerHTML = rep.months.map(function (m) {
      /* 월 구분은 절입일 기준 */
      var bars = '';
      for (var i = 1; i <= 5; i++) bars += '<i class="' + (i <= m.grade ? 'on' : '') + '"></i>';
      var favTag = m.fav === 'mid' ? ''
        : '<p class="month-fav is-' + m.fav + '">' + (m.fav === 'yong' ? '用神' : m.fav === 'hui' ? '喜神' : '忌神') + '</p>';
      return '<div class="month-row">' +
        '<div><p class="month-no">' + m.no + '月</p><p class="month-ganji">' + JA.monthName(m.label + '월') + '</p>' +
        '<p class="month-range">' + m.range + '</p>' + favTag + '</div>' +
        '<div class="month-main">' +
        '<p class="month-title">' + m.title + '</p>' +
        '<p class="month-body">' + m.body + '</p>' +
        '<p class="month-act"><span>お金・契約</span>' + m.actMoney + '</p>' +
        '<p class="month-act"><span>取引先・注意</span>' + m.actRelation + '</p>' +
        '</div>' +
        '<div class="grade">' + bars + '</div>' +
        '</div>';
    }).join('');

    var av = rep.avoid.months;
    $('avoidMonths').textContent = av.length
      ? av.map(function (m) {
        var r = m.rel.length
          ? m.rel.map(function (x) { return JA.relation(x); }).join('・')
          : (JA.tenGod(m.ganSS) + 'の気');
        return m.no + '月（' + r + '）';
      }).join('、') + ' — この月には、新しい契約・大きな支払い・引っ越しを重ねないようにしてください。'
      : '今年は特に大きくぶつかる月はありません。流れをそのまま持っていってください。';

    $('nobleDirs').innerHTML = rep.noble.list.map(function (n) {
      return '<span class="noble-dir"><b>' + JA.kanji(n.han) + '</b>' + JA.branch(n.ji) + '・' + JA.t(n.dir) + '</span>';
    }).join('');
    var nb = '貴人は、行き詰まったときに道を開いてくれる人を意味します。大切な席・契約・面談はこの方向の場所で構えると、流れが詰まりにくくなります。';
    if (rep.avoid.dir) {
      nb += 'ただし2027年の未の方向である' + JA.t(rep.avoid.dir) + 'の方向は、今年あなたの日支とぶつかるため、大きな決定をその場で即決しないでください。';
    } else {
      nb += '今年の歳運とあなたの日支はぶつからないため、方位による大きな摩擦は少ないほうです。';
    }
    $('nobleBody').textContent = nb;

    var ssMax = Math.max.apply(null, Object.keys(rep.sipsung.map).map(function (k) { return rep.sipsung.map[k]; })) || 1;
    var order = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];
    $('sipsungBars').innerHTML = order.map(function (k) {
      var c = rep.sipsung.map[k];
      var w = Math.round(c / ssMax * 100);
      return '<div class="ss-row"><span>' + JA.tenGod(k) + '</span>' +
        '<span class="ss-track"><i class="ss-fill" style="width:' + w + '%"></i></span>' +
        '<span>' + c + '</span></div>';
    }).join('');
  }

  /* ---------- 지금 고민 맞춤 처방 ----------
     입력 화면의 <select>에서 고른 고민 하나를 원국·2027 흐름과 겹쳐 한 장으로 보여준다. */
  function concernKey() {
    var sel = $('concernSelect');
    var v = sel ? sel.value : state.concern;
    return (window.Concern && window.Concern.normKey) ? window.Concern.normKey(v) : 'all';
  }

  function renderConcern(rep) {
    var box = $('concernBody');
    if (!box || !window.Concern || !state.core) return;
    var cn = window.Concern.build(state.core, rep, concernKey());
    state.concern = cn.key;

    var basis = cn.basis.map(function (t) { return '<p class="body-text dim">' + escapeHtml(t) + '</p>'; }).join('');
    var moves = cn.moves.map(function (m) {
      return '<div class="cn-row"><span class="cn-k">' + escapeHtml(m.k) + '</span>' +
        '<span class="cn-v">' + escapeHtml(m.v) + '</span></div>';
    }).join('');
    var traps = cn.traps.map(function (t) {
      return '<div class="cn-row is-trap"><span class="cn-k">' + escapeHtml(t.k) + '</span>' +
        '<span class="cn-v">' + escapeHtml(t.v) + '</span></div>';
    }).join('');

    box.innerHTML =
      '<div class="cn-head"><span class="cn-mark">' + escapeHtml(cn.mark) + '</span>' +
      '<div><p class="cn-title">' + escapeHtml(cn.label) + '</p>' +
      '<p class="cn-sub">' + escapeHtml(cn.sub) + '</p></div></div>' +
      '<p class="body-text">' + escapeHtml(cn.lead) + '</p>' +
      '<div class="divider"></div>' +
      '<p class="mini-label">あなたの四柱推命でまず読む</p>' + basis +
      '<div class="divider"></div>' +
      '<p class="mini-label">今やること</p><div class="cn-list">' + moves + '</div>' +
      '<div class="divider"></div>' +
      '<p class="mini-label">避けるべき落とし穴</p><div class="cn-list">' + traps + '</div>' +
      '<div class="divider"></div>' +
      '<p class="mini-label">いつ動くか・気を補う</p>' +
      '<p class="body-text">' + escapeHtml(cn.timing) + '</p>' +
      '<p class="body-text dim">' + escapeHtml(cn.rxLine) + '</p>' +
      '<p class="cn-year">' + escapeHtml(cn.yearLine) + '</p>' +
      '<p class="note">' + escapeHtml(cn.note) + '</p>';
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------- 2027 재물운 365일 캘린더 ---------- */
  function renderCalendar(rep) {
    if (!window.Calendar365 || !state.core || !$('cal365Grid')) return;
    if (!state.cal) state.cal = window.Calendar365.build(state.core, rep);
    var cal = state.cal;

    var sum = $('cal365Summary');
    if (sum) {
      sum.innerHTML = '<div class="cal365-sum-row">' +
        '<span class="cal365-sum-k">2027年の一年</span>' +
        '<span class="cal365-sum-v"><b class="is-good">よい流れ ' + cal.summary.good + '日</b>' +
        '<span>普通 ' + cal.summary.mid + '日</span>' +
        '<b class="is-care">慎重 ' + cal.summary.care + '日</b></span></div>' +
        '<p class="cal365-sum-note">一日の点数は、その日の日辰の天干・地支があなたの日干・用神にどう触れるかで計算しました。太い日は大きな決定を先延ばしせず、慎重な日はサイン・支払いを一日遅らせてください。</p>';
    }

    var mo = cal.months[state.calMonth - 1];
    $('cal365Title').textContent = cal.year + '年 ' + mo.no + '月';

    var cells = '';
    var firstDow = mo.days[0].dow;
    for (var b = 0; b < firstDow; b++) cells += '<span class="cal365-cell is-blank"></span>';
    mo.days.forEach(function (day) {
      var on = state.calDay === day.date ? ' is-on' : '';
      cells += '<button type="button" class="cal365-cell is-' + day.grade + on + '" ' +
        'data-date="' + day.date + '" aria-label="' + day.m + '月' + day.d + '日 ' + JA.pillar(day.label) + 'の日 ' + JA.t(day.gradeLabel) + '">' +
        '<span class="cc-d">' + day.d + '</span>' +
        '<span class="cc-g">' + JA.pillar(day.label) + '</span></button>';
    });
    $('cal365Grid').innerHTML = cells;

    renderCalDay(mo);
  }

  function renderCalDay(mo) {
    var box = $('cal365Day');
    if (!box) return;
    var day = null;
    if (state.calDay) {
      day = mo.days.filter(function (x) { return x.date === state.calDay; })[0];
    }
    if (!day) {
      var best = mo.bestDays[0] || mo.days[0];
      box.innerHTML = '<p class="cal365-day-empty">日付を押すと、その日の日辰と金運の解釈がここに出ます。' +
        'この月はよい流れ <b>' + mo.good + '日</b>・慎重 <b>' + mo.care + '日</b>です。</p>' +
        '<p class="cal365-day-hint">この月でいちばんよい日は <b>' + best.m + '/' + best.d + '</b>（' + escapeHtml(JA.pillar(best.label)) + 'の日）— ' + escapeHtml(best.note) + '</p>';
      return;
    }
    box.innerHTML = '<p class="cd-date">' + day.m + '月' + day.d + '日（' + JA.t(day.dowName) + '）</p>' +
      '<p class="cd-ganji">' + JA.pillar(day.label) + 'の日・' + escapeHtml(JA.tenGod(day.ss)) + '・' + escapeHtml(JA.tenGod(day.ssJi)) +
      (day.rel.length ? '・' + escapeHtml(day.rel.map(function (x) { return JA.relation(x); }).join('・')) : '') + '</p>' +
      '<p class="cd-score">金運 <b>' + (day.score > 0 ? '+' : '') + day.score + '点</b> ' +
      '<span class="cd-grade is-' + day.grade + '">' + JA.t(day.gradeLabel) + '</span></p>' +
      '<p class="cd-note">' + escapeHtml(day.note) + '</p>';
  }

  /* ---------- 캘린더 무료 미리보기 · 유료 게이팅 ----------
     무료: 이번 달 금운 길일 상위 3일만 공개. 365일 전체와 .ics 등록은 유료 해제 후.
     해제 상태는 기존 라이선스 로직(state.unlocked / freeOpen)을 그대로 쓴다. */
  function isUnlocked() { return isFreeOpen() || state.unlocked; }

  function renderCalPreview(rep) {
    var sec = $('calPreviewSection');
    if (!sec || !window.Calendar365 || !state.core) return;
    if (!state.cal) state.cal = window.Calendar365.build(state.core, rep);
    var cal = state.cal;
    /* ラベルが「2027年12月」のようにずれていた問題の修正。
       今年なら今月、そうでなければカレンダーの最初の月を無料プレビューに出す。 */
    var nowD = new Date();
    var sameYear = cal.year === nowD.getFullYear();
    var mo = sameYear ? cal.months[Math.min(Math.max(nowD.getMonth() + 1, 1), 12) - 1] : cal.months[0];

    $('calPreviewLabel').textContent =
      (sameYear ? '今月（' + cal.year + '年' + mo.no + '月）' : cal.year + '年' + mo.no + '月（最初の月）') +
      'の金運吉日プレビュー（無料）';
    $('calPreviewList').innerHTML = mo.bestDays.slice()
      .sort(function (a, b) { return a.d - b.d; })
      .map(function (day) {
        return '<div class="cal-preview-row">' +
          '<span class="cp-date">' + day.m + '/' + day.d + '（' + escapeHtml(JA.t(day.dowName)) + '）</span>' +
          '<span class="cp-ganji">' + escapeHtml(JA.pillar(day.label)) + 'の日</span>' +
          '<span class="cp-note">' + escapeHtml(day.note) + '</span></div>';
      }).join('');
    $('calPreviewNote').textContent =
      cal.year + '年の一年では、よい流れ ' + cal.summary.good + '日・慎重 ' + cal.summary.care +
      '日。残りの月の吉日と慎重日は、有料レポートで365日すべて見られます。';
    sec.hidden = false;
    updateCalPreviewLock();
  }

  function updateCalPreviewLock() {
    var btn = $('calPreviewBtn'), note = $('calPreviewLockNote');
    if (!btn) return;
    if (isUnlocked()) {
      btn.textContent = '2027年金運カレンダー（.ics）を保存';
      if (note) note.textContent = 'ファイルをダウンロードして開くと、GoogleカレンダーやiPhoneカレンダーにすぐ取り込めます。365日の全体像は下のカレンダーでも見られます。';
    } else {
      btn.textContent = '🔒 365日金運カレンダー（.ics）をスマホに登録する';
      if (note) note.textContent = '365日すべての吉日・慎重日と.ics登録は有料レポート（¥990）に含まれます。深掘りレポート全体とPDF保存も一緒に開きます。';
    }
  }

  function downloadIcs() {
    if (!state.cal || !state.core || !state.report) return;
    var out = window.Calendar365.ics(state.core, state.report, { cal: state.cal });
    var blob = new Blob([out.text], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = window.Calendar365.fileName(state.cal.year);
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 4000);
    toast('カレンダーファイル（.ics）を保存しました。開いて取り込んでください。');
    track('ics_download', { events: out.events });
  }

  function bindCalendar() {
    if (!$('cal365Grid') || !window.Calendar365) return;

    $('cal365Grid').addEventListener('click', function (e) {
      var cell = e.target.closest ? e.target.closest('[data-date]') : null;
      if (!cell || !state.cal) return;
      state.calDay = cell.getAttribute('data-date');
      var mo = state.cal.months[state.calMonth - 1];
      Array.prototype.forEach.call($('cal365Grid').children, function (c) {
        c.classList.toggle('is-on', c.getAttribute('data-date') === state.calDay);
      });
      renderCalDay(mo);
    });

    $('cal365Prev').addEventListener('click', function () {
      state.calMonth = state.calMonth <= 1 ? 12 : state.calMonth - 1;
      state.calDay = null;
      if (state.report) renderCalendar(state.report);
    });
    $('cal365Next').addEventListener('click', function () {
      state.calMonth = state.calMonth >= 12 ? 1 : state.calMonth + 1;
      state.calDay = null;
      if (state.report) renderCalendar(state.report);
    });

    $('icsBtn').addEventListener('click', function () {
      if (!isUnlocked()) { openModal('solo'); return; }
      downloadIcs();
    });

    if ($('calPreviewBtn')) {
      $('calPreviewBtn').addEventListener('click', function () {
        if (!isUnlocked()) {
          track('cal_preview_lock_click', {});
          openModal('solo');
          return;
        }
        downloadIcs();
      });
    }
  }

  /* ---------- PDF 소장용 문서 ---------- */
  function renderPrintDoc() {
    var box = $('printDoc');
    if (!box) return;
    /* PDF·인쇄 소장본은 유료 해제 후에만 조립한다 (무료 상태 인쇄로 새지 않게) */
    if (!isUnlocked()) { box.innerHTML = ''; return; }
    if (!window.PrintDoc || !state.core || !state.report) return;
    var cn = null;
    try { cn = window.Concern.build(state.core, state.report, concernKey()); } catch (e) { cn = null; }
    box.innerHTML = window.PrintDoc.build({
      core: state.core, rep: state.report, concern: cn, cal: state.cal
    });
  }

  /* ---------- 계산 실행 ---------- */
  function run(data) {
    var core, rep;
    try {
      core = window.SajuCore.compute({
        year: data.year, month: data.month, day: data.day,
        hour: data.hour, minute: data.minute,
        timeUnknown: data.timeUnknown,
        gender: state.gender,
        applyDST: window.CONFIG.applyKoreanDST !== false
      });
      rep = window.Report.build(core);
    } catch (e) {
      toast(e.message || '計算に失敗しました。');
      return false;
    }
    state.core = core;
    state.report = rep;
    state.cal = null;
    state.calDay = null;

    renderPillars(core);
    renderElements(rep);
    renderFree(rep, core);
    renderFreeReading(core);
    renderSoloShare();

    var paidUnlocked = !!load().unlocked;
    state.unlocked = isFreeOpen() || paidUnlocked;
    /* 캘린더 미리보기는 무료 상태에서도 이번 달 길일만 공개한다 */
    renderCalPreview(rep);
    /* 유료 데이터는 잠금이 풀린 뒤에만 DOM에 올린다 (v2 5절 무료/유료 경계)
       freeOpen이면 처음부터 심층 리포트 전체를 그린다. */
    if (state.unlocked) renderPremium(rep);
    applyLock();
    /* 본문 중간 컷 — 성별에 맞는 사주가로 갈아 끼우고 말풍선을 계산값으로 채운다 */
    if (window.WolryeongTeller) {
      window.WolryeongTeller.apply(state.gender);
      window.WolryeongTeller.fillSolo(rep);
    }

    $('result').hidden = false;
    if ($('reportActions')) $('reportActions').hidden = false;
    /* freeOpen 중에는 기기에 '유료 해제' 값을 저장하지 않는다 — 유료로 되돌렸을 때
       이미 열린 기기로 남지 않도록, 실제 결제로 풀린 값(paidUnlocked)만 보존한다. */
    store({
      unlocked: paidUnlocked,
      input: {
        year: data.year, month: data.month, day: data.day,
        hour: data.hour, minute: data.minute,
        timeUnknown: data.timeUnknown, gender: state.gender,
        concern: concernKey()
      }
    });
    track('free_diagnosis', { gender: state.gender, time_unknown: !!data.timeUnknown });
    return true;
  }

  function applyLock() {
    var prem = $('premium');
    if (!prem) return;
    var open = isFreeOpen() || state.unlocked;
    prem.classList.toggle('is-locked', !open);
    /* PDF 버튼·캘린더 미리보기 버튼도 같은 잠금 상태로 통일 */
    if ($('pdfBtn')) $('pdfBtn').textContent = open ? 'PDFを保存' : '🔒 PDFを保存（有料）';
    updateCalPreviewLock();
  }

  /* 라이선스 키 인증이 끝나면 그때 유료 리포트를 그린다 */
  document.addEventListener('wolryeong:unlocked', function () {
    state.unlocked = true;
    applyLock();
    if (state.report) renderPremium(state.report);
  });

  /* S1 하단 링크 — 이미 열려 있으면 리포트로, 아니면 결제 모달로 */
  if ($('soloReportLink')) {
    $('soloReportLink').addEventListener('click', function () {
      if ((isFreeOpen() || state.unlocked) && state.report) {
        var y = $('premium').getBoundingClientRect().top + window.pageYOffset - 70;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      } else {
        openModal('solo');
      }
    });
  }

  /* ---------- 고민 선택 · PDF ---------- */
  if ($('concernSelect')) {
    $('concernSelect').addEventListener('change', function () {
      state.concern = concernKey();
      if (state.report) {
        renderConcern(state.report);
        renderPrintDoc();
        var saved = load();
        if (saved && saved.input) {
          saved.input.concern = state.concern;
          store(saved);
        }
      }
      track('concern_select', { concern: state.concern });
    });
  }

  /* PDF 소장본 — 브라우저 인쇄 대신 A4 PDF를 직접 만들어 저장한다.
     (iOS Safari 인쇄는 페이지 나눔을 무시하고 지면을 잘라 카드·문장이 끊기고
      반쪽 페이지가 생긴다. pdfdoc.js 참고) */
  var pdfBusy = false;
  if ($('pdfBtn')) {
    $('pdfBtn').addEventListener('click', function () {
      if (!state.report) { toast('まず四柱推命を計算してください。'); return; }
      if (!isUnlocked()) {
        track('pdf_lock_click', {});
        toast('PDF保存は有料レポートに含まれます。');
        openModal('solo');
        return;
      }
      if (pdfBusy) return;
      if (!window.WolryeongPdf) {
        renderPrintDoc();
        track('print_pdf', { concern: state.concern });
        setTimeout(function () { window.print(); }, 60);
        return;
      }
      pdfBusy = true;
      var btn = $('pdfBtn');
      var label = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'PDF作成中…';
      var cn = null;
      try { cn = window.Concern.build(state.core, state.report, concernKey()); } catch (e) { cn = null; }
      track('pdf_download', { concern: state.concern });
      window.WolryeongPdf.save({
        core: state.core, rep: state.report, concern: cn, cal: state.cal
      }).then(function (out) {
        toast('PDFを保存しました・' + Math.round(out.size / 1024) + 'KB・' + out.name);
      }).catch(function (err) {
        toast(err && err.message ? err.message : 'PDFを作成できませんでした。');
      }).then(function () {
        pdfBusy = false;
        btn.disabled = false;
        btn.textContent = label;
      });
    });
  }

  /* 인쇄 직전에 소장용 문서를 다시 조립해 화면과 어긋나지 않게 한다 */
  window.addEventListener('beforeprint', function () {
    if (state.report) renderPrintDoc();
  });

  bindCalendar();

  /* ---------- 폼 ---------- */
  /* 스텝 위자드(wizard.js)가 마지막 단계가 아니면 제출을 막고 다음 단계로 넘긴다. */
  function startWithTeaser(data) {
    function go() {
      var ok = run(data);
      if (ok) {
        setTimeout(function () {
          var top = $('result').getBoundingClientRect().top + window.pageYOffset - 64;
          window.scrollTo({ top: top, behavior: 'smooth' });
        }, 60);
      }
    }
    var F = window.WolryeongFunnel;
    if (!F || !F.showTeaser) { go(); return; }
    /* 티저에 양도사 얼굴을 먼저 세팅 (듀오 — 성별 무관) */
    if (window.WolryeongTeller) window.WolryeongTeller.prepareTeaser(state.gender);
    var preview = null;
    try { preview = F.preview(data, state.gender); } catch (e) { preview = null; }
    if (!preview) { go(); return; }
    F.showTeaser(preview, go);
  }

  $('birthForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var W = window.WolryeongWizard;
    if (W && W.isComplete && !W.isComplete()) {
      W.next();
      return;
    }
    var dv = $('birthDate').value;
    if (!dv) { toast('生年月日を入力してください。'); $('birthDate').focus(); return; }

    var parts = dv.split('-').map(Number);
    var y = parts[0], mo = parts[1], d = parts[2];
    if (y < 1920 || y > 2040) { toast('1920〜2040年の間だけ計算できます。'); return; }

    var unknown = timeUnknown.checked || !$('birthTime').value;
    var tv = ($('birthTime').value || '12:00').split(':').map(Number);

    startWithTeaser({
      year: y, month: mo, day: d,
      hour: unknown ? null : tv[0],
      minute: unknown ? null : tv[1],
      timeUnknown: unknown
    });
  });

  $('recalcBtn').addEventListener('click', function () {
    if (window.WolryeongWizard && window.WolryeongWizard.reset) window.WolryeongWizard.reset();
    var top = $('birthForm').getBoundingClientRect().top + window.pageYOffset - 80;
    window.scrollTo({ top: top, behavior: 'smooth' });
    $('birthDate').focus({ preventScroll: true });
  });

  /* ---------- 결제 모달 ---------- */
  /* 궁합 화면에서 열면 상품명·설명만 바꾸고, 닫거나 다시 열면 원래 문구로 돌아간다. */
  var modalCopy = null;
  function applyModalScene(scene) {
    var titleEl = $('modalTitle'), listEl = $('modalList');
    if (!titleEl || !listEl) return;
    if (!modalCopy) {
      modalCopy = { title: titleEl.textContent, items: listEl.innerHTML };
    }
    var custom = (scene === 'gunghap' && typeof window.__ghModalScene === 'function') ? window.__ghModalScene() : null;
    if (custom) {
      titleEl.textContent = custom.title || modalCopy.title;
      listEl.innerHTML = (custom.items || []).map(function (t) {
        return '<li>' + String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</li>';
      }).join('');
    } else {
      titleEl.textContent = modalCopy.title;
      listEl.innerHTML = modalCopy.items;
    }
  }

  function openModal(scene) {
    applyModalScene(scene || 'solo');
    applyPrice();

    var gm = $('gumroadBtn');
    if (gm) {
      if (window.CONFIG.gumroadUrl) {
        gm.href = window.CONFIG.gumroadUrl;
        gm.classList.remove('is-off');
        gm.removeAttribute('aria-disabled');
      } else {
        gm.removeAttribute('href');
        gm.classList.add('is-off');
        gm.setAttribute('aria-disabled', 'true');
      }
    }

    var toss = $('tossBtn'), kakao = $('kakaoBtn');
    if (toss) {
      if (window.CONFIG.tossUrl) { toss.href = window.CONFIG.tossUrl; toss.hidden = false; toss.classList.remove('is-off'); }
      else { toss.removeAttribute('href'); toss.hidden = true; toss.classList.add('is-off'); }
    }
    if (kakao) {
      if (window.CONFIG.kakaoUrl) { kakao.href = window.CONFIG.kakaoUrl; kakao.hidden = false; kakao.classList.remove('is-off'); }
      else { kakao.removeAttribute('href'); kakao.hidden = true; kakao.classList.add('is-off'); }
    }

    var noPay = !window.CONFIG.gumroadUrl && !window.CONFIG.tossUrl && !window.CONFIG.kakaoUrl;
    $('payNote').textContent = noPay
      ? '決済リンクを準備中です。しばらくしてから、もう一度お試しください。'
      : window.CONFIG.payNote;

    setMsg('', false);
    $('modal').hidden = false;
    document.body.style.overflow = 'hidden';
    /* Gate B — 결제(라이선스 키) 화면 진입 */
    track('checkout_open', { scene: scene || 'solo', paid: !noPay });
  }
  function closeModal() {
    $('modal').hidden = true;
    document.body.style.overflow = '';
  }

  $('unlockBtn').addEventListener('click', function () { openModal('solo'); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (x) {
    x.addEventListener('click', closeModal);
  });

  if ($('gumroadBtn')) $('gumroadBtn').addEventListener('click', function (e) {
    if (!window.CONFIG.gumroadUrl) { e.preventDefault(); toast('決済リンクを準備中です。'); return; }
    /* Gate B — 실제 결제 페이지로 나가는 클릭 */
    track('checkout_click', { channel: 'gumroad' });
  });
  if ($('tossBtn')) $('tossBtn').addEventListener('click', function (e) {
    if (!window.CONFIG.tossUrl) { e.preventDefault(); toast('送金リンクを準備中です。'); }
  });
  if ($('kakaoBtn')) $('kakaoBtn').addEventListener('click', function (e) {
    if (!window.CONFIG.kakaoUrl) { e.preventDefault(); toast('送金リンクを準備中です。'); }
  });

  /* ---------- 코드 검증 ---------- */
  var verifying = false;
  var verifyTimer = null;

  function setMsg(t, ok) {
    var m = $('codeMsg');
    if (!m) return;
    m.textContent = t || '';
    m.className = 'code-msg' + (ok === true ? ' ok' : ok === 'wait' ? ' is-wait' : '');
  }

  function setBusy(on) {
    var b = $('codeBtn'), i = $('codeInput');
    if (b) { b.disabled = !!on; b.textContent = on ? '確認中…' : '確認'; }
    if (i) i.disabled = !!on;
  }

  function finishUnlock(msg) {
    state.unlocked = true;
    applyLock();
    /* 전환 완료 — 라이선스 키 인증 성공 */
    track('license_unlocked', {});
    store({ unlocked: true, input: state.core ? {
      year: state.core.input.year, month: state.core.input.month, day: state.core.input.day,
      hour: state.core.input.hour, minute: state.core.input.minute,
      timeUnknown: state.core.input.timeUnknown, gender: state.core.input.gender
    } : null });
    setMsg(msg || '確認できました。レポート全体を開きました。', true);
    document.dispatchEvent(new CustomEvent('wolryeong:unlocked'));
    setTimeout(function () {
      closeModal();
      if (typeof window.__wolryeongAfterUnlock === 'function' && window.__wolryeongAfterUnlock()) return;
      var y = $('premium').getBoundingClientRect().top + window.pageYOffset - 70;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    }, 700);
  }

  function localCodes() {
    var list = (window.CONFIG.accessCodes || []).map(function (x) { return String(x).trim().toUpperCase(); });
    if (window.CONFIG.demoCode) list.push(String(window.CONFIG.demoCode).trim().toUpperCase());
    return list;
  }

  /* Gumroad /v2/licenses/verify 로 라이선스 키 검증
     성공: success === true && !purchase.refunded && !purchase.chargebacked */
  function verifyGumroad(key) {
    var pid = String(window.CONFIG.gumroadProductId || '').trim();
    var url = window.CONFIG.gumroadVerifyUrl || 'https://api.gumroad.com/v2/licenses/verify';

    if (!pid) { setMsg('コードが一致しません。決済後に受け取ったコードをもう一度確認してください。', false); return; }
    if (typeof fetch !== 'function') {
      setMsg('このブラウザではコード確認が難しいです。最新のChrome・Safariで、もう一度お試しください。', false);
      return;
    }

    verifying = true;
    setBusy(true);
    setMsg('コードを確認しています…', 'wait');

    var body = 'product_id=' + encodeURIComponent(pid) +
      '&license_key=' + encodeURIComponent(key) +
      '&increment_uses_count=true';
    var settled = false;

    function done(fn) {
      if (settled) return;
      settled = true;
      clearTimeout(verifyTimer);
      verifying = false;
      setBusy(false);
      fn();
    }

    verifyTimer = setTimeout(function () {
      done(function () {
        setMsg('応答が遅れています。しばらくしてから、もう一度押してください。', false);
      });
    }, window.CONFIG.gumroadTimeoutMs || 15000);

    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body
    }).then(function (res) {
      return res.json().catch(function () { return null; });
    }).then(function (j) {
      done(function () {
        if (!j || typeof j !== 'object') {
          setMsg('コードを確認できませんでした。しばらくしてから、もう一度お試しください。', false);
          return;
        }
        if (j.success === true) {
          var p = j.purchase || {};
          if (p.refunded) { setMsg('返金処理された購入です。決済内容を確認してください。', false); return; }
          if (p.chargebacked) { setMsg('支払い拒否（チャージバック）処理された購入です。決済内容を確認してください。', false); return; }

          /* 사용 횟수가 상한을 넘으면 차단 (응답의 uses는 이번 확인까지 반영된 값) */
          var maxUses = Number(window.CONFIG.maxCodeUses) || 3;
          var uses = Number(j.uses);
          if (!isNaN(uses) && uses > maxUses) {
            var contactAddr = window.CONFIG.contactEmail;
            setMsg('このコードは最大使用回数（' + maxUses + '回）を超えているため、使用できません。' +
              (contactAddr ? 'ご本人で購入したコードであれば、お問い合わせメール（' + contactAddr + '）へご連絡ください。' : 'ご本人で購入したコードであれば、お問い合わせメールへご連絡ください。'), false);
            return;
          }
          finishUnlock('確認できました。レポート全体を開きました。');
          return;
        }
        var m = String(j.message || '');
        if (/does not exist|invalid/i.test(m)) {
          setMsg('コードが一致しません。決済後にメールで受け取ったコードを、そのまま貼り付けてください。', false);
        } else {
          setMsg('コードを確認できませんでした' + (m ? '（' + m + '）' : '') + '。しばらくしてから、もう一度お試しください。', false);
        }
      });
    }).catch(function () {
      done(function () {
        setMsg('Gumroadに接続できませんでした。ネットワークを確認して、もう一度お試しください。' +
          (window.CONFIG.contactEmail ? '続く場合は、お問い合わせメール（' + window.CONFIG.contactEmail + '）へご連絡ください。' : '続く場合は、決済時のメールでお問い合わせください。'), false);
      });
    });
  }

  function tryUnlock(code) {
    var raw = String(code || '').trim();
    if (!raw) { setMsg('コードを入力してください。', false); return; }
    if (verifying) return;
    if (localCodes().indexOf(raw.toUpperCase()) >= 0) {
      finishUnlock('確認できました。レポート全体を開きました。');
      return;
    }
    verifyGumroad(raw);
  }

  $('codeBtn').addEventListener('click', function () { tryUnlock($('codeInput').value); });
  $('codeInput').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); tryUnlock($('codeInput').value); }
  });

  /* ---------- 공유·초대 ---------- */
  /* 공유 기준 주소 — 지금 열린 도메인의 최상위(쿼리·해시 제거) */
  function shareBaseUrl() {
    return (location.origin + location.pathname).replace(/[?#].*$/, '');
  }

  function copyFallback(text, okMsg) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast(okMsg); } catch (e) { toast(text); }
    document.body.removeChild(ta);
  }

  function copyText(text, okMsg) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(function () { toast(okMsg || 'コピーしました。'); })
        .catch(function () { copyFallback(text, okMsg || 'コピーしました。'); });
    } else {
      copyFallback(text, okMsg || 'コピーしました。');
    }
  }

  function openX(text) {
    if (!text || !window.WolryeongShare) return;
    var w = window.open(window.WolryeongShare.xIntent(text), '_blank', 'noopener');
    if (!w) toast('ポップアップがブロックされました。文章をコピーしてXに貼り付けてください。');
  }

  /* ---------- 카카오톡 공유 (앱 키 없이) ----------
     모바일: OS 공유 시트(navigator.share)를 띄워 카톡으로 바로 보낸다.
     PC·미지원·공유 실패: 문구+링크를 클립보드에 복사해 붙여넣게 안내한다(카드 미리보기). */
  function kakaoShare(o, trackName) {
    var S = window.WolryeongShare;
    if (!S || !o) return;
    var p = S.kakaoPayload(o);
    function copyForKakao() {
      copyText(p.clipboard, S.kakaoCopyMessage());
      if (trackName) track(trackName + '_copy', {});
    }
    if (S.canNativeShare() && S.isMobileBrowser() && navigator.share) {
      try {
        var res = navigator.share({ title: p.title, text: p.text, url: p.url });
        if (res && typeof res.then === 'function') {
          res.then(function () {
            if (trackName) track(trackName, {});
          }).catch(function (err) {
            if (err && err.name === 'AbortError') return; /* 사용자가 그냥 닫음 */
            copyForKakao();
          });
        }
        return;
      } catch (e) {
        /* 동기 예외(권한·정책) → 아래 복사 폴백 */
      }
    }
    copyForKakao();
  }

  /* 1인 리포트의 공유 재료 — 초대 링크(내 사주 담김)와 팩폭 한 줄 */
  function soloShareData() {
    var S = window.WolryeongShare;
    if (!S || !state.core || !state.core.input) return null;
    var input = state.core.input;
    var ilju = state.core.pillarName ? JA.pillar(state.core.pillarName.day.name) + '日柱' : '';
    var kw = '';
    try { kw = window.Gunghap.freeReading(state.core).keyword2027 || ''; } catch (e) { kw = ''; }
    var url = S.inviteUrl(input, 'lover', shareBaseUrl());
    return {
      base: shareBaseUrl(),
      url: url,
      quote: S.soloQuote({ ilju: ilju, keyword: kw }),
      quoteFull: S.soloQuote({ ilju: ilju, keyword: kw, url: url }),
      invite: S.inviteText(url, 'lover'),
      inviteBody: S.inviteText('', 'lover')
    };
  }

  function renderSoloShare() {
    var d = soloShareData();
    if (!d || !$('soloQuotePreview')) return;
    $('soloQuotePreview').textContent = d.quote;
  }

  if ($('inviteCopyBtn')) {
    $('inviteCopyBtn').addEventListener('click', function () {
      var d = soloShareData();
      if (!d) { toast('まずあなたの四柱推命を計算してください。'); return; }
      copyText(d.invite, '招待リンクをコピーしました。相手に貼り付けるだけで大丈夫です。');
      track('invite_copy', { mode: 'lover' });
    });
  }

  if ($('inviteXBtn')) {
    $('inviteXBtn').addEventListener('click', function () {
      var d = soloShareData();
      if (!d) { toast('まずあなたの四柱推命を計算してください。'); return; }
      openX(d.invite);
      track('invite_x', { mode: 'lover' });
    });
  }

  if ($('inviteKakaoBtn')) {
    $('inviteKakaoBtn').addEventListener('click', function () {
      var d = soloShareData();
      if (!d) { toast('まずあなたの四柱推命を計算してください。'); return; }
      kakaoShare({ title: '私と結婚・共同事業したら、お金は増える？', text: d.inviteBody, url: d.url }, 'invite_kakao');
    });
  }

  if ($('soloQuoteCopyBtn')) {
    $('soloQuoteCopyBtn').addEventListener('click', function () {
      var d = soloShareData();
      if (!d) { toast('まずあなたの四柱推命を計算してください。'); return; }
      copyText(d.quoteFull, '核心の一言をコピーしました。');
      track('solo_quote_copy', {});
    });
  }

  if ($('soloQuoteXBtn')) {
    $('soloQuoteXBtn').addEventListener('click', function () {
      var d = soloShareData();
      if (!d) { toast('まずあなたの四柱推命を計算してください。'); return; }
      openX(d.quoteFull);
      track('solo_quote_x', {});
    });
  }

  if ($('soloQuoteKakaoBtn')) {
    $('soloQuoteKakaoBtn').addEventListener('click', function () {
      var d = soloShareData();
      if (!d) { toast('まずあなたの四柱推命を計算してください。'); return; }
      kakaoShare({ title: '私のお金の四柱推命、核心の一言', text: d.quote, url: d.url }, 'solo_quote_kakao');
    });
  }

  /* 일반 사이트 링크만 복사 — 내 생년월일이 링크에 담기지 않는 쪽 */
  $('shareBtn').addEventListener('click', function () {
    copyText(shareBaseUrl(), '通常のサイトリンクをコピーしました。（あなたの生年月日は含まれません）');
    track('share_plain', {});
  });

  /* ---------- 스크롤 상태 ---------- */
  window.addEventListener('scroll', function () {
    document.querySelector('.topbar').classList.toggle('is-stuck', window.pageYOffset > 8);
  }, { passive: true });

  /* ---------- 초기화 ---------- */
  (function init() {
    var saved = load();
    state.unlocked = isFreeOpen() || !!saved.unlocked;

    /* 초기 로드: 결과 영역(#result, #ghResult)은 숨긴 채로 시작한다.
       결과는 (1) 스텝 폼 제출(run), (2) 초대 링크(?a=…, gunghap-ui setView),
       (3) 저장된 기존 세션(saved.input) 복원일 때만 연다. */
    if ($('result')) $('result').hidden = true;
    if ($('ghResult')) $('ghResult').hidden = true;

    if (window.CONFIG.contactEmail) {
      var footerInfo = 'お問い合わせ <a href="mailto:' + window.CONFIG.contactEmail + '">' + window.CONFIG.contactEmail + '</a>';
      if (window.CONFIG.businessInfo) footerInfo += '<br>' + window.CONFIG.businessInfo;
      $('footerInfo').innerHTML = footerInfo;
    } else {
      $('footerInfo').textContent = window.CONFIG.businessInfo || '';
    }
    applyPrice();

    if (saved.input) {
      var i = saved.input;
      $('birthDate').value = i.year + '-' + pad(i.month) + '-' + pad(i.day);
      if (i.timeUnknown) {
        timeUnknown.checked = true;
        timeInput.disabled = true;
        timeInput.style.opacity = '.4';
      } else {
        $('birthTime').value = pad(i.hour) + ':' + pad(i.minute);
      }
      if (i.gender) {
        state.gender = i.gender;
        Array.prototype.forEach.call(document.querySelectorAll('.seg[data-gender]'), function (x) {
          var on = x.getAttribute('data-gender') === i.gender;
          x.classList.toggle('is-on', on);
          x.setAttribute('aria-checked', on ? 'true' : 'false');
        });
      }
      if (i.concern) {
        state.concern = i.concern;
        if ($('concernSelect')) $('concernSelect').value = i.concern;
      }
      run({
        year: i.year, month: i.month, day: i.day,
        hour: i.hour, minute: i.minute, timeUnknown: i.timeUnknown
      });
    }
  })();

  window.__app = {
    run: run,
    state: state,
    openUnlockModal: function (scene) { openModal(scene); },
    isUnlocked: function () { return !!state.unlocked; }
  };
})();
