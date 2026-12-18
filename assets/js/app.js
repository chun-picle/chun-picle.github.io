/* ============================================================
 * 월령 · 화면 로직 (app.js)
 * ============================================================ */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var state = { gender: 'f', core: null, report: null, unlocked: false, concern: 'all', cal: null, calMonth: 1, calDay: null };

  /* ---------- 무료 오픈 모드 ----------
     config.js의 freeOpen 한 줄로 유료 잠금과 무료 오픈을 갈아 끼운다.
     true면 결제·라이선스 키 없이 심층 리포트 전체를 처음부터 그린다. */
  function isFreeOpen() { return !!(window.CONFIG && window.CONFIG.freeOpen); }
  /* 유료 잠금 해제 여부 — 무료 오픈(freeOpen) 또는 라이선스 인증(state.unlocked).
     심층 리포트·365일 캘린더·.ics·PDF·2인 궁합 전체가 이 값을 따른다. */
  function isUnlocked() { return isFreeOpen() || !!state.unlocked; }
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

  /* ---------- 가격 · 할인 표시 ---------- */
  /* config.js의 priceLabel(판매가)·originalPriceLabel(정가)·discountLabel(할인율)을
     잠금 영역과 결제 모달에 함께 반영한다. */
  function setPriceText(id, value, hideWhenEmpty) {
    var el = $(id);
    if (!el) return;
    el.textContent = value || '';
    if (hideWhenEmpty) el.style.display = value ? '' : 'none';
  }
  function applyPrice() {
    var c = window.CONFIG || {};
    var now = c.priceLabel || '';
    var was = c.originalPriceLabel || '';
    var off = c.discountLabel || '';

    setPriceText('modalPrice', now);
    setPriceText('unlockBtnPrice', now);
    setPriceText('modalAnchor', c.anchorLabel || '');
    setPriceText('modalPriceWas', was, true);
    setPriceText('lockPriceWas', was, true);
    setPriceText('modalPriceOff', off, true);
    setPriceText('lockPriceOff', off, true);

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
    s += i.timeUnknown ? ' 출생 · 시각 미상' : ' ' + pad(i.hour) + ':' + pad(i.minute);
    s += i.gender === 'm' ? ' · 남성' : ' · 여성';
    return s;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function renderPillars(core) {
    var p = core.pillarName;
    var order = [];
    if (p.hour) order.push({ key: 'hour', label: '시주', cls: '' });
    order.push({ key: 'day', label: '일주', cls: 'is-day' });
    order.push({ key: 'month', label: '월주', cls: '' });
    order.push({ key: 'year', label: '년주', cls: '' });

    var html = order.map(function (o) {
      var pl = p[o.key];
      var ssGan = pl.sipsungGan === '일간' ? '나' : pl.sipsungGan;
      return '<div class="pillar ' + o.cls + '">' +
        '<p class="pillar-head">' + o.label + '</p>' +
        '<p class="pillar-ss">' + ssGan + '</p>' +
        '<p class="pillar-char">' + pl.ganHan + '</p>' +
        '<p class="pillar-char">' + pl.jiHan + '</p>' +
        '<p class="pillar-ss">' + pl.sipsungJi + '</p>' +
        '<p class="pillar-el"><i class="el-dot" style="background:' + elColor(pl.elGan) + '"></i>' + pl.elGan +
        '<i class="el-dot" style="background:' + elColor(pl.elJi) + '; margin-left:5px"></i>' + pl.elJi + '</p>' +
        '</div>';
    }).join('');

    var wrap = $('pillars');
    wrap.className = 'pillars' + (p.hour ? '' : ' three');
    wrap.innerHTML = html;

    var note = '한자 위·아래 작은 글씨는 나(일간)를 기준으로 본 그 글자의 기운 이름(십성)입니다. ';
    if (core.input.dstFixed) note += core.notes.join(' ') + ' ';
    if (!p.hour) note += '출생 시각을 몰라 시주를 제외한 6글자로 계산했습니다.';
    $('pillarNote').textContent = note;
  }

  function renderElements(rep) {
    var max = Math.max.apply(null, rep.elements.map(function (e) { return e.count; }));
    var html = rep.elements.map(function (e) {
      var pct = e.pct;
      var w = max ? Math.round(e.count / max * 100) : 0;
      return '<div class="el-row">' +
        '<span class="el-name">' + e.el + '</span>' +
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
    $('resultEyebrow').textContent = '내 사주 여덟 글자 · 2027 정미년';
    $('resultTitle').textContent = p.day.name + '일주 · ' + rep.dayMaster.name;
    $('resultSub').textContent = fmtBirth(core);
    $('iljuKey').innerHTML = rep.ilju.key.map(function (k) { return '<span>' + k + '</span>'; }).join('');
    $('iljuTitle').textContent = p.day.name + '일주 — ' + rep.ilju.title;
    $('iljuBody').textContent = rep.ilju.body;
    $('dmName').textContent = rep.dayMaster.name;
    $('dmSub').textContent = rep.dayMaster.sub;
    $('dmBody').textContent = rep.dayMaster.b;

    $('yearLine').textContent = rep.y2027.title;
    $('yearLead').textContent = rep.y2027.body.split('. ')[0] + '.';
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
    if ($('soloReportLink') && isFreeOpen()) $('soloReportLink').textContent = '심층 리포트 전체 보기 — 지금 무료';
  }
  document.addEventListener('DOMContentLoaded', function () {
    applyFunnelCopy();
    /* 저장된 입력으로 이미 결과를 그린 경우(스크립트 순서상 GUNGHAP_CONTENT가 늦게 온다) 다시 채운다 */
    if (state.core) { renderFreeReading(state.core); renderSoloShare(); }
  });

  function monthLabel(m) {
    return m.no + '월(' + m.label + ')';
  }

  var KIND_NAME = { bi: '비겁', in: '인성', sik: '식상', jae: '재성', gwan: '관성' };

  /* ---------- 신강/신약 · 용신 ---------- */
  function renderStrength(rep) {
    if (!$('strengthLabel')) return;
    var st = rep.strength, ys = rep.yongsin;

    $('strengthLabel').textContent = st.label;
    $('strengthSub').textContent = st.levelText;
    $('strengthPct').textContent = '나를 돕는 힘 ' + st.ratio + '%';
    $('strengthDrain').textContent = '빠져나가는 힘 ' + (100 - st.ratio) + '%';
    $('strengthFill').style.width = st.ratio + '%';

    var flags = [
      { on: st.deukryeong, k: '태어난 달', v: st.deukryeong ? '힘 받음' : '힘 못 받음' },
      { on: st.deukji, k: '내 자리', v: st.deukji ? '힘 받음' : '힘 못 받음' },
      { on: st.deukse, k: '주변 힘', v: st.deukse ? '넉넉함' : '부족함' }
    ];
    $('strengthFlags').innerHTML = flags.map(function (f) {
      return '<span class="flag ' + (f.on ? 'is-on' : '') + '"><b>' + f.k + '</b>' + f.v + '</span>';
    }).join('');

    $('strengthBody').textContent = st.body;

    $('strengthTable').innerHTML = st.detail.map(function (d) {
      var on = d.kind === 'bi' || d.kind === 'in';
      return '<div class="st-row ' + (on ? 'is-support' : '') + '">' +
        '<span>' + d.name + '</span><span>' + d.el + '</span>' +
        '<span>' + KIND_NAME[d.kind] + '</span><span>' + d.points + '점</span></div>';
    }).join('') +
      '<p class="note">여덟 글자에 점수를 매긴 표입니다. 태어난 달의 아래 글자 30점 · 내 자리(일지) 15점 · 태어난 달의 위 글자 15점 · 시각의 위 글자 11점 · 태어난 해의 아래 글자 10점 · 시각의 아래 글자 10점 · 태어난 해의 위 글자 9점(합 100)으로 무게를 두고, 나를 돕는 기운(비겁 1.0 · 인성 0.95)과 빠져나가는 기운(식상 0.9 · 재성 1.0 · 관성 1.15)의 세기를 곱해 더합니다.</p>';

    var ysList = [
      { k: '용신 · 가장 힘이 되는 기운', el: ys.yongEl, han: ys.yongHan, cls: 'is-yong' },
      { k: '희신 · 용신을 돕는 기운', el: ys.huiEl, han: ys.huiHan, cls: 'is-hui' },
      { k: '기신 · 줄이면 좋은 기운', el: ys.giEl, han: ys.giHan, cls: 'is-gi' }
    ];
    $('yongsinGrid').innerHTML = ysList.map(function (x) {
      var info = window.CONTENT.ELEMENT_INFO[x.el];
      return '<div class="ys-card ' + x.cls + '">' +
        '<p class="ys-k">' + x.k + '</p>' +
        '<p class="ys-el"><i style="background:' + info.color + '"></i>' + x.el + ' <span>' + x.han + '</span></p>' +
        '<p class="ys-n">' + info.key + '</p></div>';
    }).join('');
    $('yongsinBody').textContent = ys.reason;

    var rx = ys.rx;
    $('rxTitle').textContent = '부족한 기운 채우기 — ' + ys.yongEl + '(' + ys.yongHan + ') 기운을 내 편으로 만드는 법';
    var rows = [
      { k: '색', v: rx.color },
      { k: '방위', v: rx.dir },
      { k: '업종·일', v: rx.industry },
      { k: '생활 루틴', v: rx.routine },
      { k: '피할 패턴', v: rx.avoid }
    ];
    $('rxGrid').innerHTML = rows.map(function (r) {
      return '<div class="rx-row"><span class="rx-k">' + r.k + '</span><span class="rx-v">' + r.v + '</span></div>';
    }).join('');
    $('rxNote').textContent = '반대로 ' + ys.giEl + '(' + ys.giHan + ') 기운(기신)은 줄일수록 좋습니다. ' +
      ys.giRx.nature + ' 쪽으로 흐르는 습관 — ' + ys.giRx.avoid + ' — 을 먼저 정리하세요.';
  }

  /* ---------- 대운 ---------- */
  function renderDaeun(rep) {
    if (!$('daeunStrip')) return;
    var d = rep.daeun;
    $('daeunMeta').textContent = d.whoText + ' · ' + d.directionText +
      ' — 10년 운이 시작되는 나이(대운수) ' + d.startAge + '세 · 지금 만 ' + d.age + '세';
    $('daeunStrip').innerHTML = d.list.map(function (x, i) {
      var now = i === d.currentIndex;
      return '<div class="daeun-cell tone-' + x.tone + (now ? ' is-now' : '') + '">' +
        '<p class="dc-age">' + x.startAge + '–' + x.endAge + '세</p>' +
        '<p class="dc-char">' + x.label + '</p>' +
        '<p class="dc-ss">' + x.ganSS + '·' + x.jiSS + '</p>' +
        '<p class="dc-year">' + x.startYear + '년~</p>' +
        (now ? '<span class="dc-now">지금</span>' : '') +
        '</div>';
    }).join('');
    $('daeunNote').textContent = d.directionReason + ' 대운(大運)은 10년마다 바뀌는 큰 흐름이고, 표의 나이는 만 나이 기준입니다. 시작 연도는 태어난 해에 대운수를 더해 표시하며, 옆으로 넘기면 여덟 구간을 모두 볼 수 있습니다.';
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
          (dm.group === 'life' ? '냥도사의 일반 운세 30' : '양도사의 돈복 70') + '</p>';
      }
      var who = dm.who === 'nyang'
        ? { name: '냥도사', face: 'assets/img/face-f.jpg?v=20261212i' }
        : { name: '양도사', face: 'assets/img/face-m.jpg?v=20261212i' };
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
        extra = '<div class="divider"></div><p class="mini-label">계절별 주의 루틴</p><div class="season-list">' +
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
      '<div class="leak-card is-contract"><p class="leak-title">2027년 계약·명의 리스크</p>' +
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
      return '<div class="quarter-card q-' + qcls + '">' +
        '<p class="q-key">' + q.key + ' · ' + first + '~' + last + '월</p>' +
        '<p class="q-label">' + q.label + '</p>' +
        '<p class="q-head">' + q.head + '</p>' +
        '<div class="q-bar"><i style="width:' + pct + '%"></i></div>' +
        '<p class="q-avg">평균 ' + q.avg + '점</p>' +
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
      '여덟 글자를 네 기둥(년·월·일·시)으로 나눠, 기둥마다 위 글자(천간)·아래 글자(지지)와 그 속에 숨은 글자(지장간), 기운의 단계(12운성), 비어 있는 자리(공망)까지 폅니다. ' +
      '아래 글자는 겉글자보다 안쪽을 더 많이 담기 때문에, 실제 성격과 운의 바탕은 그 속에 숨은 글자에서 드러납니다.';

    var table = $('wongukTable');
    table.className = 'wk-table' + (rows.length === 3 ? ' three' : '');

    var html = '<div class="wk-cell wk-head wk-corner">구분</div>' + rows.map(function (r) {
      return '<div class="wk-cell wk-head' + (r.key === 'day' ? ' is-day' : '') + '">' +
        '<b>' + r.label + '</b><span>' + r.palace + '</span></div>';
    }).join('');

    function line(label, fn) {
      return '<div class="wk-cell wk-rowhead">' + label + '</div>' + rows.map(function (r) {
        return '<div class="wk-cell' + (r.key === 'day' ? ' is-day' : '') + '">' + fn(r) + '</div>';
      }).join('');
    }

    html += line('천간', function (r) {
      return '<p class="wk-char">' + r.ganHan + '</p>' +
        '<p class="wk-ko">' + r.ganH + ' · ' + r.ganEl + '</p>' +
        '<p class="wk-ss">' + (r.key === 'day' ? '일간' : r.ganSS) + '</p>';
    });
    html += line('지지', function (r) {
      return '<p class="wk-char">' + r.jiHan + '</p>' +
        '<p class="wk-ko">' + r.jiH + ' · ' + r.jiEl + '</p>' +
        '<p class="wk-ss">' + r.jiSS + '</p>';
    });
    html += line('숨은 글자', function (r) {
      return '<div class="wk-hidden">' + r.hidden.map(function (h) {
        return '<p><span class="wkh-role">' + h.role + '</span><b>' + h.han + '</b>' +
          '<span class="wkh-ss">' + h.ss + '</span></p>';
      }).join('') + '</div>';
    });
    html += line('기운 단계', function (r) {
      return '<p class="wk-us">' + r.unsung.name + '</p><p class="wk-han">' + r.unsung.han + '</p>';
    });
    html += line('공망', function (r) {
      var tags = [];
      if (r.gongmang) tags.push('<span class="wk-gm">일주</span>');
      if (r.gongmangYear) tags.push('<span class="wk-gm is-year">년주</span>');
      return tags.length ? tags.join('') : '<span class="wk-none">–</span>';
    });
    table.innerHTML = html;

    var y = w.year2027, gm = w.gongmang;
    $('wonguk2027').innerHTML =
      '<p class="mini-label">2027년, 내 기운은 어느 단계인가(12운성)</p>' +
      '<p class="wk-2027-head">' + y.unsung.name + '(' + y.unsung.han + ') — ' + y.unsungShort + '</p>' +
      '<p class="body-text">' + y.unsungBody + '</p>' +
      '<div class="divider"></div>' +
      '<p class="mini-label">공망(비어 있는 자리) 살펴보기</p>' +
      '<div class="gm-box">' +
      '<p class="gm-line"><b>일주 기준</b> ' + gm.dayText + ' — ' +
      (gm.pillars.length ? gm.pillars.join('·') + '가 공망에 듭니다' : '해당하는 기둥 없음') + '</p>' +
      '<p class="gm-line"><b>년주 기준</b> ' + gm.yearText + ' — ' +
      (gm.yearPillars.length ? gm.yearPillars.join('·') + '가 공망에 듭니다' : '해당하는 기둥 없음') + '</p>' +
      '<p class="gm-note">' + y.note + '</p>' +
      '</div>';
  }

  function renderGyeok(rep) {
    var w = rep.wonguk;
    if (!w || !$('gyeokName')) return;
    $('gyeokName').textContent = w.gyeok.name;
    $('gyeokHead').textContent = w.gyeok.head;
    $('gyeokBody').textContent = w.gyeok.body;

    $('patternList').innerHTML = w.patterns.map(function (p) {
      return '<div class="pat-row"><p class="pat-name">' + p.name + '<span>' + p.head + '</span></p>' +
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
        '<span class="rel-badge ' + (badge[r.type] || '') + '">' + r.type + '</span>' +
        '<div class="rel-main"><p class="rel-name">' + r.name +
        (r.adjacent === false ? '<span class="rel-far">기둥이 떨어짐</span>' : '') + '</p>' +
        '<p class="rel-body">' + r.body + '</p></div></div>';
    }).join('')
      : '<p class="body-text">원국 안에서 뚜렷하게 성립한 합·충·형·파·해가 없습니다. 기둥끼리 서로 간섭하지 않아, 바깥 사건보다 자기 선택으로 판이 갈리는 사주입니다.</p>';

    $('relNote').textContent =
      '합·충·형·파·해는 글자끼리 끌리거나 부딪히는 다섯 가지 관계입니다. 위 글자(천간)의 합·충은 이웃한 기둥끼리 성립하고, 아래 글자(지지)의 관계는 거리가 멀수록 힘이 약해집니다. ' +
      '10년 운이나 해마다 들어오는 운이 여기 닿으면, 여기서 잡힌 관계가 실제 사건으로 다시 흔들립니다.';

    $('sinsalGrid').innerHTML = w.sinsal.length ? w.sinsal.map(function (s) {
      var kindText = s.kind === 'good' ? '귀인' : s.kind === 'caution' ? '주의' : '특성';
      return '<div class="sinsal-card is-' + s.kind + '">' +
        '<div class="sinsal-top"><p class="sinsal-name">' + s.name +
        ' <span>' + s.han + '</span></p><span class="sinsal-kind">' + kindText + '</span></div>' +
        '<p class="sinsal-pillars">' + s.base + ' · ' + s.pillars.join('·') + '</p>' +
        '<p class="sinsal-head">' + s.head + '</p>' +
        '<p class="sinsal-body">' + s.body + '</p></div>';
    }).join('')
      : '<p class="body-text">원국에 뚜렷하게 걸린 신살이 없습니다. 신살은 강조점일 뿐이라, 없다고 해서 삶의 결이 비어 있는 것은 아닙니다.</p>';

    $('sinsalNote').textContent =
      '신살은 사주의 뼈대(오행·격국)를 바꾸지 않고 색을 더하는 요소입니다. 여기서는 원국에 실제로 글자가 있는 것만 추렸습니다.';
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
      : '뚜렷한 공격 구간이 없습니다. 이 해는 벌기보다 지키는 쪽이 남습니다.';
    $('defendList').textContent = rep.wealth.defend.length
      ? rep.wealth.defend.map(function (m) { return monthLabel(m) + ' ' + m.range; }).join(' · ')
      : '큰 위험 구간은 없습니다. 다만 큰 지출은 한 번 더 확인하세요.';

    if (rep.wealth.best) {
      var b = rep.wealth.best;
      $('bestMonthNote').textContent = '가장 힘이 실리는 달은 ' + b.no + '월(' + b.label + ', ' + b.range + ')입니다. ' +
        '계약·단가 협상·영업처럼 결과가 남는 일은 이 달에 몰아넣는 편이 좋습니다. 반대로 ' +
        (rep.wealth.defend.length ? rep.wealth.defend[0].no + '월처럼 눌리는 달에는 새 결제와 새 약속을 만들지 마세요.' : '눌리는 달에는 큰 결정을 미루세요.');
    }

    $('months').innerHTML = rep.months.map(function (m) {
      /* 월 구분은 절입일 기준 */
      var bars = '';
      for (var i = 1; i <= 5; i++) bars += '<i class="' + (i <= m.grade ? 'on' : '') + '"></i>';
      var favTag = m.fav === 'mid' ? ''
        : '<p class="month-fav is-' + m.fav + '">' + (m.fav === 'yong' ? '용신' : m.fav === 'hui' ? '희신' : '기신') + '</p>';
      return '<div class="month-row">' +
        '<div><p class="month-no">' + m.no + '월</p><p class="month-ganji">' + m.label + '월</p>' +
        '<p class="month-range">' + m.range + '</p>' + favTag + '</div>' +
        '<div class="month-main">' +
        '<p class="month-title">' + m.title + '</p>' +
        '<p class="month-body">' + m.body + '</p>' +
        '<p class="month-act"><span>돈·계약</span>' + m.actMoney + '</p>' +
        '<p class="month-act"><span>거래처·주의</span>' + m.actRelation + '</p>' +
        '</div>' +
        '<div class="grade">' + bars + '</div>' +
        '</div>';
    }).join('');

    var av = rep.avoid.months;
    $('avoidMonths').textContent = av.length
      ? av.map(function (m) {
        var r = m.rel.length ? m.rel.join('·') : (m.ganSS + ' 기운');
        return m.no + '월(' + r + ')';
      }).join(', ') + ' — 이 달에는 새 계약·큰 결제·이사를 겹치지 않게 잡으세요.'
      : '올해는 특별히 크게 부딪히는 달이 없습니다. 흐름을 그대로 가져가세요.';

    $('nobleDirs').innerHTML = rep.noble.list.map(function (n) {
      return '<span class="noble-dir"><b>' + n.han + '</b>' + n.ji + ' · ' + n.dir + '</span>';
    }).join('');
    var nb = '귀인(貴人)은 막힐 때 길을 열어 주는 사람을 뜻합니다. 중요한 자리·계약·면담은 이 방향의 자리에서 잡으면 흐름이 덜 막힙니다. ';
    if (rep.avoid.dir) {
      nb += '다만 2027년 미(未)의 방향인 ' + rep.avoid.dir + ' 방향은 올해 내 일지와 부딪히니, 큰 결정을 그 자리에서 즉석으로 내리지는 마세요.';
    } else {
      nb += '올해 세운과 내 일지가 부딪히지 않아 방위로 인한 큰 마찰은 적은 편입니다.';
    }
    $('nobleBody').textContent = nb;

    var ssMax = Math.max.apply(null, Object.keys(rep.sipsung.map).map(function (k) { return rep.sipsung.map[k]; })) || 1;
    var order = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];
    $('sipsungBars').innerHTML = order.map(function (k) {
      var c = rep.sipsung.map[k];
      var w = Math.round(c / ssMax * 100);
      return '<div class="ss-row"><span>' + k + '</span>' +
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
      '<p class="mini-label">내 사주로 먼저 읽기</p>' + basis +
      '<div class="divider"></div>' +
      '<p class="mini-label">지금 할 일</p><div class="cn-list">' + moves + '</div>' +
      '<div class="divider"></div>' +
      '<p class="mini-label">피해야 할 함정</p><div class="cn-list">' + traps + '</div>' +
      '<div class="divider"></div>' +
      '<p class="mini-label">언제 움직일까 · 기운 채우기</p>' +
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
        '<span class="cal365-sum-k">2027년 한 해</span>' +
        '<span class="cal365-sum-v"><b class="is-good">좋은 흐름 ' + cal.summary.good + '일</b>' +
        '<span>보통 ' + cal.summary.mid + '일</span>' +
        '<b class="is-care">신중 ' + cal.summary.care + '일</b></span></div>' +
        '<p class="cal365-sum-note">하루 점수는 그날 일진의 천간·지지가 내 일간·용신에 어떻게 닿는지로 계산했습니다. 굵은 날은 큰 결정을 미루지 말고, 신중한 날은 서명·결제를 하루 미루세요.</p>';
    }

    var mo = cal.months[state.calMonth - 1];
    $('cal365Title').textContent = cal.year + '년 ' + mo.no + '월';

    var cells = '';
    var firstDow = mo.days[0].dow;
    for (var b = 0; b < firstDow; b++) cells += '<span class="cal365-cell is-blank"></span>';
    mo.days.forEach(function (day) {
      var on = state.calDay === day.date ? ' is-on' : '';
      cells += '<button type="button" class="cal365-cell is-' + day.grade + on + '" ' +
        'data-date="' + day.date + '" aria-label="' + day.m + '월 ' + day.d + '일 ' + day.label + '일 ' + day.gradeLabel + '">' +
        '<span class="cc-d">' + day.d + '</span>' +
        '<span class="cc-g">' + day.label + '</span></button>';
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
      box.innerHTML = '<p class="cal365-day-empty">날짜를 누르면 그날의 일진과 재물운 해석이 여기 나옵니다. ' +
        '이 달은 좋은 흐름 <b>' + mo.good + '일</b> · 신중 <b>' + mo.care + '일</b>입니다.</p>' +
        '<p class="cal365-day-hint">이달 가장 좋은 날은 <b>' + best.m + '/' + best.d + '</b>(' + escapeHtml(best.label) + '일) — ' + escapeHtml(best.note) + '</p>';
      return;
    }
    box.innerHTML = '<p class="cd-date">' + day.m + '월 ' + day.d + '일 (' + day.dowName + ')</p>' +
      '<p class="cd-ganji">' + day.label + '(' + day.hanja + ')일 · ' + escapeHtml(day.ss) + ' · ' + escapeHtml(day.ssJi) +
      (day.rel.length ? ' · ' + escapeHtml(day.rel.join('·')) : '') + '</p>' +
      '<p class="cd-score">재물운 <b>' + (day.score > 0 ? '+' : '') + day.score + '점</b> ' +
      '<span class="cd-grade is-' + day.grade + '">' + day.gradeLabel + '</span></p>' +
      '<p class="cd-note">' + escapeHtml(day.note) + '</p>';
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
      toast('캘린더 파일(.ics)을 저장했습니다. 열어서 가져오면 됩니다.');
      track('ics_download', { events: out.events });
    });
  }

  /* ---------- PDF 소장용 문서 ---------- */
  function renderPrintDoc() {
    var box = $('printDoc');
    if (!box) return;
    /* PDF·인쇄 소장본은 유료 해제 후에만 조립한다 (잠금 상태 인쇄로 새지 않게) */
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
      toast(e.message || '계산에 실패했습니다.');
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
    var open = isUnlocked();
    prem.classList.toggle('is-locked', !open);
    /* 결과 상단 PDF 버튼도 같은 잠금 상태로 통일 */
    if ($('pdfBtn')) $('pdfBtn').textContent = open ? 'PDF 소장본 저장' : '🔒 PDF 소장본 저장 (유료)';
    if ($('pdfActionNote')) $('pdfActionNote').hidden = open;
  }

  /* 라이선스 키 인증이 끝나면 그때 유료 리포트를 그린다 */
  document.addEventListener('wolryeong:unlocked', function () {
    state.unlocked = true;
    applyLock();
    if (state.report) renderPremium(state.report);
  });

  /* 결제 전에는 고민 선택을 바꿔도 유료 처방·PDF를 DOM에 조립하지 않는다 */
  function refreshConcernIfUnlocked() {
    if (!state.report || !isUnlocked()) return;
    renderConcern(state.report);
    renderPrintDoc();
  }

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
        refreshConcernIfUnlocked();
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
      if (!state.report) { toast('먼저 사주를 계산해 주세요.'); return; }
      if (!isUnlocked()) {
        track('pdf_lock_click', {});
        toast('PDF 소장본은 유료 리포트에 포함됩니다.');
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
      btn.textContent = 'PDF 만드는 중…';
      var cn = null;
      try { cn = window.Concern.build(state.core, state.report, concernKey()); } catch (e) { cn = null; }
      track('pdf_download', { concern: state.concern });
      window.WolryeongPdf.save({
        core: state.core, rep: state.report, concern: cn, cal: state.cal
      }).then(function (out) {
        toast('PDF를 저장했습니다 · ' + Math.round(out.size / 1024) + 'KB · ' + out.name);
      }).catch(function (err) {
        toast(err && err.message ? err.message : 'PDF를 만들지 못했습니다.');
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
  window.addEventListener('afterprint', function () {
    if (!isUnlocked() && $('printDoc')) $('printDoc').innerHTML = '';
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
    if (!dv) { toast('생년월일을 넣어 주세요.'); $('birthDate').focus(); return; }

    var parts = dv.split('-').map(Number);
    var y = parts[0], mo = parts[1], d = parts[2];
    if (y < 1920 || y > 2040) { toast('1920~2040년 사이만 계산할 수 있습니다.'); return; }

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
      ? '결제 링크를 준비 중입니다. 잠시 뒤 다시 시도해 주세요.'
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
    if (!window.CONFIG.gumroadUrl) { e.preventDefault(); toast('결제 링크를 준비 중입니다.'); return; }
    /* Gate B — 실제 결제 페이지로 나가는 클릭 */
    track('checkout_click', { channel: 'gumroad' });
  });
  if ($('tossBtn')) $('tossBtn').addEventListener('click', function (e) {
    if (!window.CONFIG.tossUrl) { e.preventDefault(); toast('토스 송금 링크를 준비 중입니다.'); }
  });
  if ($('kakaoBtn')) $('kakaoBtn').addEventListener('click', function (e) {
    if (!window.CONFIG.kakaoUrl) { e.preventDefault(); toast('카카오페이 송금 링크를 준비 중입니다.'); }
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
    if (b) { b.disabled = !!on; b.textContent = on ? '확인 중…' : '확인'; }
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
    setMsg(msg || '확인됐습니다. 전체 리포트를 열었습니다.', true);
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

    if (!pid) { setMsg('코드가 맞지 않습니다. 결제 후 받은 코드를 다시 확인해 주세요.', false); return; }
    if (typeof fetch !== 'function') {
      setMsg('이 브라우저에서는 코드 확인이 어렵습니다. 최신 크롬·사파리에서 다시 시도해 주세요.', false);
      return;
    }

    verifying = true;
    setBusy(true);
    setMsg('코드를 확인하는 중입니다…', 'wait');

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
        setMsg('응답이 늦어지고 있습니다. 잠시 뒤 다시 눌러 주세요.', false);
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
          setMsg('코드를 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.', false);
          return;
        }
        if (j.success === true) {
          var p = j.purchase || {};
          if (p.refunded) { setMsg('환불 처리된 구매입니다. 결제 내역을 확인해 주세요.', false); return; }
          if (p.chargebacked) { setMsg('지급 거부(차지백) 처리된 구매입니다. 결제 내역을 확인해 주세요.', false); return; }

          /* 사용 횟수가 상한을 넘으면 차단 (응답의 uses는 이번 확인까지 반영된 값) */
          var maxUses = Number(window.CONFIG.maxCodeUses) || 1;
          var uses = Number(j.uses);
          if (!isNaN(uses) && uses > maxUses) {
            var contactAddr = window.CONFIG.contactEmail;
            setMsg('이 코드는 최대 사용 횟수(' + maxUses + '회)를 초과해 사용할 수 없습니다.' +
              (contactAddr ? ' 본인이 구매한 코드가 맞다면 문의 메일(' + contactAddr + ')로 연락해 주세요.' : ' 본인이 구매한 코드가 맞다면 문의 메일로 연락해 주세요.'), false);
            return;
          }
          finishUnlock('확인됐습니다. 전체 리포트를 열었습니다.');
          return;
        }
        var m = String(j.message || '');
        if (/does not exist|invalid/i.test(m)) {
          setMsg('코드가 맞지 않습니다. 결제 후 메일로 받은 코드를 그대로 붙여넣어 주세요.', false);
        } else {
          setMsg('코드를 확인하지 못했습니다' + (m ? ' (' + m + ')' : '') + '. 잠시 뒤 다시 시도해 주세요.', false);
        }
      });
    }).catch(function () {
      done(function () {
        setMsg('Gumroad에 연결하지 못했습니다. 네트워크 확인 후 다시 시도해 주세요.' +
          (window.CONFIG.contactEmail ? ' 계속되면 문의 메일(' + window.CONFIG.contactEmail + ')로 연락해 주세요.' : ' 계속되면 결제하신 메일로 문의해 주세요.'), false);
      });
    });
  }

  function tryUnlock(code) {
    var raw = String(code || '').trim();
    if (!raw) { setMsg('코드를 입력해 주세요.', false); return; }
    if (verifying) return;
    if (localCodes().indexOf(raw.toUpperCase()) >= 0) {
      finishUnlock('확인됐습니다. 전체 리포트를 열었습니다.');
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
        .then(function () { toast(okMsg || '복사했어요.'); })
        .catch(function () { copyFallback(text, okMsg || '복사했어요.'); });
    } else {
      copyFallback(text, okMsg || '복사했어요.');
    }
  }

  function openX(text) {
    if (!text || !window.WolryeongShare) return;
    var w = window.open(window.WolryeongShare.xIntent(text), '_blank', 'noopener');
    if (!w) toast('팝업이 막혔어요. 문구를 복사해서 X에 붙여넣어 주세요.');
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
    var ilju = state.core.pillarName ? state.core.pillarName.day.name + '일주' : '';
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
      if (!d) { toast('먼저 내 사주를 계산해 주세요.'); return; }
      copyText(d.invite, '초대 링크를 복사했어요. 상대에게 붙여넣기만 하면 됩니다.');
      track('invite_copy', { mode: 'lover' });
    });
  }

  if ($('inviteXBtn')) {
    $('inviteXBtn').addEventListener('click', function () {
      var d = soloShareData();
      if (!d) { toast('먼저 내 사주를 계산해 주세요.'); return; }
      openX(d.invite);
      track('invite_x', { mode: 'lover' });
    });
  }

  if ($('inviteKakaoBtn')) {
    $('inviteKakaoBtn').addEventListener('click', function () {
      var d = soloShareData();
      if (!d) { toast('먼저 내 사주를 계산해 주세요.'); return; }
      kakaoShare({ title: '나랑 결혼·동업하면 돈 벌까?', text: d.inviteBody, url: d.url }, 'invite_kakao');
    });
  }

  if ($('soloQuoteCopyBtn')) {
    $('soloQuoteCopyBtn').addEventListener('click', function () {
      var d = soloShareData();
      if (!d) { toast('먼저 내 사주를 계산해 주세요.'); return; }
      copyText(d.quoteFull, '팩폭 한 줄을 복사했어요.');
      track('solo_quote_copy', {});
    });
  }

  if ($('soloQuoteXBtn')) {
    $('soloQuoteXBtn').addEventListener('click', function () {
      var d = soloShareData();
      if (!d) { toast('먼저 내 사주를 계산해 주세요.'); return; }
      openX(d.quoteFull);
      track('solo_quote_x', {});
    });
  }

  if ($('soloQuoteKakaoBtn')) {
    $('soloQuoteKakaoBtn').addEventListener('click', function () {
      var d = soloShareData();
      if (!d) { toast('먼저 내 사주를 계산해 주세요.'); return; }
      kakaoShare({ title: '내 돈사주 팩폭 한 줄', text: d.quote, url: d.url }, 'solo_quote_kakao');
    });
  }

  /* 일반 사이트 링크만 복사 — 내 생년월일이 링크에 담기지 않는 쪽 */
  $('shareBtn').addEventListener('click', function () {
    copyText(shareBaseUrl(), '일반 사이트 링크를 복사했어요. (내 생년월일은 담기지 않습니다)');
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
      var footerInfo = '문의 <a href="mailto:' + window.CONFIG.contactEmail + '">' + window.CONFIG.contactEmail + '</a>';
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
