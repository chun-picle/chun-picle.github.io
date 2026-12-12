/* ============================================================
 * 월령 · 2인 궁합 화면 (gunghap-ui.js)
 *  - 리포트 탭 전환(2027 내 리포트 / 2인 궁합)
 *  - A·B 생년월일시 입력 → Gunghap 계산 → 무료 미리보기 + 유료 리포트
 *  - 잠금 해제는 기존 라이선스 키 흐름(app.js 모달)을 그대로 쓴다.
 *  - 결과·공유 문구에는 생년월일을 쓰지 않는다.
 * ============================================================ */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var LS_KEY = 'wolryeong.v1';

  /* 日本語表示ヘルパー — ja.js が未読込でも落ちないようフォールバック付き。
     計算コアの韓国語値(五行・十神・干支・関係名)は表示時にここで変換する。 */
  function ja(fn, v) {
    var h = window.WolryeongJA;
    return (h && typeof h[fn] === 'function') ? h[fn](v) : v;
  }
  /* grade は内部比較用の韓国語値のまま受け取り、表示だけ日本語にする */
  var GRADE_LABEL = { '좋음': '良い', '보통': '普通', '조심': '注意' };
  function gradeLabel(g) { return GRADE_LABEL[g] || g; }
  /* conflictAdvice.type も内部キー。表示用ラベルに変換する */
  var ADVICE_TYPE_LABEL = {
    '천간충': '天干の沖', '지지충': '地支の沖', '오행상극': '五行の相剋',
    '형·파·해': '刑・破・害', '재물': '財運'
  };
  function adviceTypeLabel(t) { return ADVICE_TYPE_LABEL[t] || ja('t', t); }
  /* pair('자-오')・kind('형') の表示変換 */
  function pairLabel(pair) { return ja('relation', pair); }
  function kindLabel(kind) { return ja('relation', kind); }

  var state = {
    view: 'solo',
    mode: 'lover',
    result: null,
    unlocked: false
  };

  /* ---------- 무료 오픈 모드 ----------
     config.js의 freeOpen이 true면 2인 궁합도 결제·라이선스 키 없이 전체가 열린다.
     Gate B(잠금 상자)·Gate C(1인 리포트 안내) 카드는 감춘다. */
  function isFreeOpen() { return !!(window.CONFIG && window.CONFIG.freeOpen); }
  if (isFreeOpen() && document.documentElement) {
    document.documentElement.classList.add('is-free-open');
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* 전환 계측 — window.wolryeongTrack은 HTML <head> 스니펫이 정의한다(없으면 무시) */
  function track(name, data) {
    try { if (typeof window.wolryeongTrack === 'function') window.wolryeongTrack(name, data); } catch (e) {}
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  function savedUnlocked() {
    try { return !!JSON.parse(localStorage.getItem(LS_KEY) || '{}').unlocked; } catch (e) { return false; }
  }

  /* ---------- 탭 ---------- */
  function setView(view) {
    state.view = view === 'gunghap' ? 'gunghap' : 'solo';
    var solo = state.view === 'solo';

    if ($('soloView')) $('soloView').hidden = !solo;
    if ($('ghView')) $('ghView').hidden = solo;

    Array.prototype.forEach.call(document.querySelectorAll('.modetab'), function (b) {
      var on = b.getAttribute('data-view') === state.view;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });

    /* 각 탭의 결과는 그 탭에서만 보인다 */
    var soloReport = window.__app && window.__app.state && window.__app.state.report;
    if ($('result')) $('result').hidden = !(solo && soloReport);
    if ($('ghResult')) $('ghResult').hidden = !(!solo && state.result);
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-view]'), function (el) {
    el.addEventListener('click', function (e) {
      setView(el.getAttribute('data-view'));
      var target = state.view === 'gunghap' ? $('ghForm') : $('birthForm');
      if (target) {
        e.preventDefault();
        var y = target.getBoundingClientRect().top + window.pageYOffset - 76;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
    });
  });

  /* ---------- 관계 모드 ---------- */
  var MODE_HELP = {
    lover: '夫婦・カップルモード — 共同資産・不動産・生活費の呼吸と、2027年の二人の財運の流れを見ます。',
    business: '共同事業・取引先モード — 持分・精算・収益配分に重みを置いて、一緒にお金を稼ぐ形を見ます。'
  };

  Array.prototype.forEach.call(document.querySelectorAll('.mode-seg'), function (b) {
    b.addEventListener('click', function () {
      Array.prototype.forEach.call(document.querySelectorAll('.mode-seg'), function (x) {
        x.classList.remove('is-on');
        x.setAttribute('aria-checked', 'false');
      });
      b.classList.add('is-on');
      b.setAttribute('aria-checked', 'true');
      state.mode = b.getAttribute('data-mode') === 'business' ? 'business' : 'lover';
      if ($('ghModeHelp')) $('ghModeHelp').textContent = MODE_HELP[state.mode];
      if (state.result) recompute();
    });
  });

  /* ---------- 시각 모름 토글 ---------- */
  ['A', 'B'].forEach(function (k) {
    var cb = $('ghUnknown' + k), ti = $('ghTime' + k);
    if (!cb || !ti) return;
    cb.addEventListener('change', function () {
      ti.disabled = cb.checked;
      ti.style.opacity = cb.checked ? '.4' : '1';
    });
    ti.addEventListener('input', function () {
      if (ti.value && cb.checked) {
        cb.checked = false;
        ti.disabled = false;
        ti.style.opacity = '1';
      }
    });
  });

  /* ---------- 입력 읽기 ---------- */
  function readPerson(k) {
    var dv = $('ghDate' + k) ? $('ghDate' + k).value : '';
    if (!dv) return { error: k + 'の生年月日を入れてください。' };
    var p = dv.split('-').map(Number);
    if (p[0] < 1920 || p[0] > 2040) return { error: '1920〜2040年の間だけ計算できます。' };

    var unknown = ($('ghUnknown' + k) && $('ghUnknown' + k).checked) || !($('ghTime' + k) && $('ghTime' + k).value);
    var tv = (($('ghTime' + k) && $('ghTime' + k).value) || '12:00').split(':').map(Number);

    return {
      year: p[0], month: p[1], day: p[2],
      hour: unknown ? null : tv[0],
      minute: unknown ? null : tv[1],
      timeUnknown: unknown
    };
  }

  function compute() {
    var a = readPerson('A'), b = readPerson('B');
    if (a.error) { toast(a.error); if ($('ghDateA')) $('ghDateA').focus(); return null; }
    if (b.error) { toast(b.error); if ($('ghDateB')) $('ghDateB').focus(); return null; }
    try {
      return window.Gunghap.fromBirth(a, b, state.mode);
    } catch (e) {
      toast(e.message || '相性を計算できませんでした。');
      return null;
    }
  }

  function recompute() {
    var res = compute();
    if (!res) return;
    render(res);
    applyLock();
    if ($('ghResult')) $('ghResult').hidden = false;
  }

  /* ---------- 렌더 ---------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function gradeClass(g) { return g === '좋음' ? 'good' : (g === '조심' ? 'care' : 'mid'); }

  function F() {
    var K = window.GUNGHAP_CONTENT || {};
    return K.funnel || {};
  }

  /* ---------- 렌더 ----------
     결제 전(S3)에는 무료 범위만 DOM에 올린다. 유료 문구·점수는 인증 후에만 그린다. */
  function render(res) {
    state.result = res;
    var pv = window.Gunghap.freePreview(res);

    renderFree(pv, res);
    if (state.unlocked) renderPaid(res);
    else renderSkeleton(res);

    if ($('ghGateTop')) $('ghGateTop').hidden = isFreeOpen() || !!state.unlocked;
    /* Gate C — 1인 리포트로 잇는 카드도 결제를 전제하는 문구라 무료 오픈 중에는 감춘다 */
    if ($('ghCrossSell')) $('ghCrossSell').hidden = isFreeOpen() ? true : !state.unlocked;
    applyLock();
  }

  /* 무료 미리보기 — 총점·구간·끌림·좋은 달 1개 */
  function renderFree(pv, res) {
    $('ghEyebrow').textContent = '二人のお金の相性 · ' + res.modeLabel;
    $('ghTitle').textContent = '二人の2027年のお金の流れ';
    $('ghScore').textContent = pv.score;
    $('ghBand').textContent = pv.bandTitle;
    $('ghAttractionName').textContent = pv.attractionName;
    $('ghAttraction').textContent = pv.attractionText;

    /* 좋은 달 1개 */
    var card = $('ghGoodMonthCard');
    card.innerHTML = '';
    var head = el('div', 'gh-good');
    head.appendChild(el('span', 'gh-good-no', pv.goodMonth.no + '月'));
    head.appendChild(el('span', 'pill ' + gradeClass(pv.goodMonth.grade), gradeLabel(pv.goodMonth.grade)));
    head.appendChild(el('span', 'gh-good-label', monthLabelBare(pv.goodMonth.label) + (pv.goodMonth.range ? ' · ' + pv.goodMonth.range : '')));
    card.appendChild(head);
    card.appendChild(el('p', 'gh-month-comment', pv.goodMonth.comment));
    if (!isFreeOpen()) {
      card.appendChild(el('p', 'note', '12か月の共同財運カレンダーは、レポート全体で開きます。'));
    }

    if ($('ghDisclaimerTop')) $('ghDisclaimerTop').textContent = '* ' + (window.GUNGHAP_CONTENT.meta || {}).disclaimer;

    renderGhShare();
  }

  /* 결제 전 자리표시자 — 축 이름만 보이고 점수·해석은 없다 */
  function renderSkeleton(res) {
    var box = $('ghSkeleton');
    if (!box) return;
    box.innerHTML = '';
    res.axes.forEach(function (ax) {
      var row = el('div', 'sk-row');
      var head = el('div', 'sk-axis');
      head.appendChild(el('b', null, ax.name));
      head.appendChild(el('span', null, '·····点'));
      row.appendChild(head);
      row.appendChild(el('i'));
      box.appendChild(row);
    });
    box.appendChild(el('p', 'note', '2027年の月別共同財運カレンダー・組み合わせ解説・お金の対立の対処法は、レポート全体で開きます。'));
  }

  /* 유료 전체 리포트 (S5) */
  function renderPaid(res) {
    /* 구간 해석 */
    $('ghBandTitle').textContent = res.score + '点 · ' + res.band.title;
    $('ghBandSummary').textContent = res.band.summary;
    $('ghBandAdvice').textContent = res.band.advice;

    var ys = res.yongsin;
    $('ghYongsin').textContent =
      'Aに足りない気は' + ja('el', ys.a) + '、Bに足りない気は' + ja('el', ys.b) + 'です。反対に、Aが強い気は' + ja('el', ys.strongA) + '、Bが強い気は' + ja('el', ys.strongB) + 'です。' +
      '一人の強い気が相手の空きを埋めると、一緒にいるときに互いが楽になって、お金のシナジーにも点数が上乗せされます。';
    /* 축 */
    var box = $('ghAxes');
    box.innerHTML = '';
    res.axes.forEach(function (ax) {
      var cardEl = el('div', 'gh-axis');
      var top = el('div', 'gh-axis-top');
      top.appendChild(el('span', 'gh-axis-name', ax.name));
      var sc = el('span', 'gh-axis-score');
      sc.appendChild(el('b', null, String(ax.score)));
      sc.appendChild(document.createTextNode(' / ' + ax.max));
      top.appendChild(sc);
      cardEl.appendChild(top);
      var bar = el('div', 'gh-bar');
      var fill = el('i');
      fill.style.width = ax.percent + '%';
      bar.appendChild(fill);
      cardEl.appendChild(bar);
      cardEl.appendChild(el('p', null, ax.text));
      box.appendChild(cardEl);
    });

    /* 이어주는 코드 */
    var links = $('ghLinks');
    links.innerHTML = '';
    if (res.links.stem) {
      links.appendChild(linkItem(res.links.stem.title, res.links.stem.text));
    } else {
      links.appendChild(linkItem(res.links.stemNone.title, res.links.stemNone.text));
    }
    if (res.links.branches.length) {
      res.links.branches.forEach(function (b) {
        links.appendChild(linkItem(b.title, b.text, b.where));
      });
    }

    /* 부딪히는 지점 */
    var cl = $('ghClashes');
    cl.innerHTML = '';
    if (res.clashes.stemText) {
      cl.appendChild(linkItem(res.clashes.stemText.title, res.clashes.stemText.text, '日干・日干'));
    }
    res.clashes.chung.forEach(function (c) {
      cl.appendChild(linkItem(c.title || (pairLabel(c.pair) + 'の沖'), c.text || '', c.where + ' · ' + pairLabel(c.pair)));
    });
    if (res.clashes.etc.length) {
      var chips = el('div', 'gh-chips');
      var seen = {};
      res.clashes.etc.forEach(function (c) {
        var key = c.kind + c.pair;
        if (seen[key]) return;
        seen[key] = true;
        chips.appendChild(el('span', 'gh-chip', kindLabel(c.kind) + ' · ' + pairLabel(c.pair)));
      });
      if (cl.children.length) cl.appendChild(el('div', 'divider'));
      cl.appendChild(linkItem(res.clashes.general.title, res.clashes.general.text));
      cl.appendChild(chips);
      var where = el('p', 'gh-where', res.clashes.etc.map(function (c) { return kindLabel(c.kind) + ' ' + c.where; }).join(' · '));
      cl.appendChild(where);
    }
    if (!cl.children.length) {
      cl.appendChild(el('p', 'body-text', '日干と地支に、直接ぶつかる沖・刑・破・害はありません。'));
    }

    /* 십성 — 돈·사업에서의 역할을 붙여 읽는다 */
    var SS_MEAN = {
      비견: '同じ気質のお金のパートナー、決定権が曖昧になりやすい関係',
      겁재: '推進力と支出が一緒に膨らむ関係',
      식신: '収入を安定させる側',
      상관: 'お金を稼ぐアイデアが多い側',
      편재: '大きなお金の感覚がある側',
      정재: '精算と貯蓄を担ってくれる側',
      편관: 'プレッシャーの中でお金を守り抜く側',
      정관: 'ルールで資産を守る側',
      편인: '人と違う視点で資産を見る側',
      정인: '土台と保証を担う側'
    };
    function ssLabel(name) {
      return ja('tenGod', name) + (SS_MEAN[name] ? '：' + SS_MEAN[name] : '');
    }
    var tg = $('ghTenGod');
    tg.innerHTML = '';
    tg.appendChild(el('p', 'mini-label', 'BがAにとって — ' + ssLabel(res.tenGod.nameAB)));
    tg.appendChild(el('p', 'body-text', res.tenGod.textAB));
    tg.appendChild(el('div', 'divider'));
    tg.appendChild(el('p', 'mini-label', 'AがBにとって — ' + ssLabel(res.tenGod.nameBA)));
    tg.appendChild(el('p', 'body-text dim', res.tenGod.textBA));

    /* 돈 궁합 보완 처방 — 가장 약한 축 기준으로 역할·계약·정산 규칙을 렌더 */
    var pr = res.prescription;
    if (pr && $('ghPrescriptionLead')) {
      $('ghPrescriptionLead').textContent = pr.lead;
      $('ghPrescriptionWeak').textContent = '一番弱い軸 — ' + pr.weakestName + '（' + pr.weakestScore + ' / ' + pr.weakestMax + '）';
      $('ghPrescriptionRisk').textContent = pr.risk;
      $('ghPrescriptionFixes').innerHTML = pr.fixes.map(function (f) {
        return '<div class="fix-row"><span class="fix-k">' + f.k + '</span><span class="fix-v">' + f.v + '</span></div>';
      }).join('');
      $('ghPrescriptionRoles').innerHTML = [
        { k: '収益づくり', v: pr.roles.income },
        { k: '資金管理', v: pr.roles.cash },
        { k: '不動産・大きなお金', v: pr.roles.property },
        { k: '最終確認', v: pr.roles.check }
      ].map(function (r) {
        return '<div class="rx-row"><span class="rx-k">' + r.k + '</span><span class="rx-v">' + r.v + '</span></div>';
      }).join('');
      $('ghPrescriptionHousehold').textContent = pr.household;
      $('ghPrescriptionBusiness').textContent = pr.business;

      /* 함께 살 집·사무실 방위·입지 */
      if (pr.house && $('ghPrescriptionHouse')) {
        $('ghPrescriptionHouseTitle').textContent = pr.house.title;
        $('ghPrescriptionHouseLead').textContent = pr.house.lead;
        $('ghPrescriptionHouseRows').innerHTML = pr.house.rows.map(function (r) {
          if (r.zones) {
            return '<div class="dm-row fs-area"><span class="dm-k">' + r.k + '</span>' +
              '<div class="fs-zones">' + r.zones.map(function (z) {
                return '<div class="fs-zone"><b>' + z.zone + '</b><span>' + z.picks + '</span></div>';
              }).join('') + '</div></div>';
          }
          return '<div class="dm-row"><span class="dm-k">' + r.k + '</span><span class="dm-v">' + r.v + '</span></div>';
        }).join('');
        $('ghPrescriptionHouseMode').textContent = pr.house.modeNote;
        if ($('ghPrescriptionHouseNote')) $('ghPrescriptionHouseNote').textContent = pr.house.note || '';
      }
    }

    /* 12개월 */
    var cal = $('ghMonths');
    cal.innerHTML = '';
    res.months.forEach(function (m) {
      var row = el('div', 'gh-month');
      var left = el('div', 'gh-month-left');
      left.appendChild(el('span', 'gh-month-no', m.no + '月'));
      left.appendChild(el('span', 'pill ' + gradeClass(m.grade), gradeLabel(m.grade)));
      var body = el('div', 'gh-month-body');
      body.appendChild(el('p', 'gh-month-label', monthLabelBare(m.label) + (m.range ? ' · ' + m.range : '')));
      body.appendChild(el('p', 'gh-month-comment', m.comment));
      var badge = [];
      var relWord = { '육합': 'くっつく（合）', '삼합': 'くっつく（三合）', '충': 'ぶつかる（沖）', '형': 'ずれる（刑）', '파': 'ひびが入る（破）', '해': '傷がつく（害）' };
      if (m.personal.a) badge.push('Aの場所と' + (relWord[m.personal.a] || ja('relation', m.personal.a)));
      if (m.personal.b) badge.push('Bの場所と' + (relWord[m.personal.b] || ja('relation', m.personal.b)));
      if (badge.length) body.appendChild(el('p', 'gh-month-badge', 'この月の文字 · ' + badge.join(' / ')));
      row.appendChild(left);
      row.appendChild(body);
      cal.appendChild(row);
    });

    /* 갈등 대처법 */
    var ad = $('ghAdvice');
    ad.innerHTML = '';
    res.advice.forEach(function (a, i) {
      if (i) ad.appendChild(el('div', 'divider'));
      ad.appendChild(linkItem(a.title, a.advice, adviceTypeLabel(a.type)));
    });

    /* 마무리 */
    $('ghClosingLabel').textContent = res.mode === 'business' ? '2027年、二人のお金' : '2027年、二人の財運';
    $('ghClosing').textContent = res.closing;
    $('ghDisclaimer').textContent = '* ' + res.disclaimer;

    /* 보완 처방 앞 일러스트 컷 — 가장 약한 축을 사주가 목소리로 짚는다 */
    if (window.WolryeongTeller) window.WolryeongTeller.fillGunghap(res);
  }

  /* ラベルにすでに「2月（…）」と月が入っていて左の数字と重なる。
     先頭の月表記を外し、括弧も外して本文だけ残す。 */
  function monthLabelBare(label) {
    return String(label || '')
      .replace(/^\s*\d+\s*[월月]\s*/, '')
      .replace(/^[(（]\s*/, '').replace(/\s*[)）]$/, '')
      .trim();
  }

  function linkItem(title, text, where) {
    var box = el('div', 'gh-item');
    if (title) box.appendChild(el('h4', null, title));
    if (text) box.appendChild(el('p', null, text));
    if (where) box.appendChild(el('p', 'gh-where', where));
    return box;
  }

  /* ---------- 잠금 ---------- */
  function applyLock() {
    var prem = $('ghPremium');
    if (!prem) return;
    prem.classList.toggle('is-locked', !state.unlocked);
  }

  function setUnlocked(on) {
    state.unlocked = !!on;
    applyLock();
  }

  /* 잠금이 풀리면 그때 유료 리포트를 그린다 */
  document.addEventListener('wolryeong:unlocked', function () {
    setUnlocked(true);
    if (state.result) render(state.result);
    if ($('ghGateTop')) $('ghGateTop').hidden = true;
    if ($('ghCrossSell')) $('ghCrossSell').hidden = isFreeOpen() ? true : false;
  });

  function openPay(scene) {
    if (window.__app && window.__app.openUnlockModal) window.__app.openUnlockModal(scene || 'gunghap');
  }

  if ($('ghUnlockBtn')) {
    $('ghUnlockBtn').addEventListener('click', function () { openPay('gunghap'); });
  }
  if ($('ghGateTopBtn')) {
    $('ghGateTopBtn').addEventListener('click', function () { openPay('gunghap'); });
  }

  /* ---------- 문구·게이트 (v2 5절) ---------- 공구는 GUNGHAP_CONTENT.funnel에서만 가져온다 */
  (function gates() {
    var Fn = F();
    var top = Fn.previewTop || {};
    var bottom = Fn.previewBottom || {};
    var cross = Fn.crossSell || {};
    if ($('ghGateTopText')) $('ghGateTopText').textContent = top.text || '';
    if ($('ghGateTopCta')) $('ghGateTopCta').textContent = top.cta || '';
    if ($('ghGateTopSub')) $('ghGateTopSub').textContent = top.sub || '';
    if ($('ghGateBottomText')) $('ghGateBottomText').textContent = bottom.text || '';
    if ($('ghUnlockBtnLabel')) $('ghUnlockBtnLabel').textContent = top.cta || '';
    if ($('ghCrossSellText')) $('ghCrossSellText').textContent = cross.text || '';
    if ($('ghCrossSellLabel')) $('ghCrossSellLabel').textContent = cross.cta || '';
    var K = window.GUNGHAP_CONTENT;
    if (K && $('ghLockDesc')) $('ghLockDesc').textContent = K.paywall.ctaSub;
  })();

  /* Gate C — 궁합을 결제한 사람에게 1인 리포트로 이어진다.
     상품 구조상 라이선스 키 하나로 두 리포트가 함께 열리므로 추가 결제는 없다. */
  if ($('ghCrossSellBtn')) {
    $('ghCrossSellBtn').addEventListener('click', function () {
      var A = state.result && state.result.cores ? state.result.cores.a : null;
      if (A && window.__app && window.__app.run) {
        var i = A.input;
        window.__app.run({
          year: i.year, month: i.month, day: i.day,
          hour: i.hour, minute: i.minute, timeUnknown: i.timeUnknown
        });
      }
      setView('solo');
      setTimeout(function () {
        var target = $('result') && !$('result').hidden ? $('result') : $('birthForm');
        if (!target) return;
        var y = target.getBoundingClientRect().top + window.pageYOffset - 64;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }, 80);
    });
  }

  /* Gate A — 무료 1인 진단(S1)의 A 입력을 그대로 궁합 입력으로 넘긴다 */
  function prefillA(input) {
    if (!input || !$('ghDateA')) return;
    $('ghDateA').value = input.year + '-' + pad(input.month) + '-' + pad(input.day);
    var cb = $('ghUnknownA'), ti = $('ghTimeA');
    if (input.timeUnknown || input.hour == null) {
      if (cb) cb.checked = true;
      if (ti) { ti.disabled = true; ti.style.opacity = '.4'; }
    } else {
      if (cb) cb.checked = false;
      if (ti) {
        ti.disabled = false;
        ti.style.opacity = '1';
        ti.value = pad(input.hour) + ':' + pad(input.minute || 0);
      }
    }
  }

  if ($('gateABtn')) {
    $('gateABtn').addEventListener('click', function () {
      var core = window.__app && window.__app.state ? window.__app.state.core : null;
      if (core && core.input) prefillA(core.input);
      /* Gate A — 무료 1인 진단에서 2인 궁합으로 넘어가는 클릭 (결제 없음) */
      track('gate_a_to_gunghap', { prefilled: !!(core && core.input) });
      setView('gunghap');
      var target = $('ghForm');
      if (!target) return;
      var y = target.getBoundingClientRect().top + window.pageYOffset - 76;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    });
  }

  /* 잠금 해제 뒤에는 궁합 결과로 스크룤 */
  window.__wolryeongAfterUnlock = function () {
    if (state.view !== 'gunghap' || !state.result) return false;
    var y = $('ghPremium').getBoundingClientRect().top + window.pageYOffset - 70;
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    return true;
  };

  /* 결제 모달에 궁합 상품 설명을 넣는다(닫을 때는 app.js가 원래 문구로 돌린다) */
  window.__ghModalScene = function () {
    var K = window.GUNGHAP_CONTENT;
    if (!K) return null;
    return {
      title: K.meta.product,
      items: [K.paywall.ctaSub, K.paywall.afterPurchase]
    };
  };

  /* ---------- 폼 ---------- */
  if ($('ghForm')) {
    $('ghForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var res = compute();
      if (!res) return;
      setUnlocked(state.unlocked || savedUnlocked());
      render(res);
      if ($('ghResult')) $('ghResult').hidden = false;
      track('gunghap_free_preview', { mode: state.mode });
      setTimeout(function () {
        var y = $('ghResult').getBoundingClientRect().top + window.pageYOffset - 64;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }, 60);
    });
  }

  if ($('ghRecalc')) {
    $('ghRecalc').addEventListener('click', function () {
      var target = $('ghForm');
      if (!target) return;
      var y = target.getBoundingClientRect().top + window.pageYOffset - 80;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      if ($('ghDateA')) $('ghDateA').focus({ preventScroll: true });
    });
  }

  /* ---------- 공유 (점수·구간만) ---------- */
  function shareBase() {
    return (location.origin + location.pathname).replace(/[?#].*$/, '');
  }

  function copyText(text, okMsg) {
    if (!text) return;
    function fallback() {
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
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg); }).catch(fallback);
    } else {
      fallback();
    }
  }

  function openX(text) {
    if (!text || !window.WolryeongShare) return;
    var w = window.open(window.WolryeongShare.xIntent(text), '_blank', 'noopener');
    if (!w) toast('ポップアップがブロックされました。要約をコピーしてXに貼り付けてください。');
  }

  /* 카카오톡 공유 (앱 키 없이) — 모바일은 OS 공유 시트, PC는 문구+링크 복사 */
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

  function ghShareData() {
    var S = window.WolryeongShare;
    if (!S || !state.result) return null;
    var o = { score: state.result.score, band: state.result.band.title, mode: state.result.mode };
    return {
      preview: S.gunghapSummary(o),
      full: S.gunghapSummary({ score: o.score, band: o.band, mode: o.mode, url: shareBase() }),
      url: shareBase()
    };
  }

  function renderGhShare() {
    var d = ghShareData();
    if (d && $('ghQuotePreview')) $('ghQuotePreview').textContent = d.preview;
  }

  if ($('ghShareBtn')) {
    $('ghShareBtn').addEventListener('click', function () {
      var d = ghShareData();
      if (!d) return;
      copyText(d.full, '私たちのお金の相性の要約をコピーしました。相手に貼り付けるだけです。');
      track('gunghap_summary_copy', { mode: state.mode });
    });
  }

  if ($('ghQuoteXBtn')) {
    $('ghQuoteXBtn').addEventListener('click', function () {
      var d = ghShareData();
      if (!d) return;
      openX(d.full);
      track('gunghap_summary_x', { mode: state.mode });
    });
  }

  if ($('ghQuoteKakaoBtn')) {
    $('ghQuoteKakaoBtn').addEventListener('click', function () {
      var d = ghShareData();
      if (!d) return;
      kakaoShare({ title: '私たち二人のお金の相性の結果', text: d.preview, url: d.url }, 'gunghap_summary_kakao');
    });
  }

  /* ---------- 가격 문구 ---------- */
  (function prices() {
    var c = window.CONFIG || {};
    if ($('ghLockPriceWas')) $('ghLockPriceWas').textContent = c.originalPriceLabel || '';
    if ($('ghLockPriceOff')) $('ghLockPriceOff').textContent = c.discountLabel || '';
  })();

  /* ---------- 초대 링크(?a=…)로 들어온 경우 ----------
     친구가 보낸 링크에는 보낸 사람(A)의 생년월일시·성별이 담겨 있다.
     A 칸을 자동으로 채우고 2인 궁합 화면을 열어, 받은 사람은 B만 넣으면 된다. */
  function applyInvite() {
    var S = window.WolryeongShare;
    if (!S || !$('ghDateA')) return false;
    var inv = S.readInvite(location.search);
    if (!inv) return false;
    prefillA(inv.person);
    if (inv.mode === 'business') {
      state.mode = 'business';
      Array.prototype.forEach.call(document.querySelectorAll('.mode-seg'), function (x) {
        var on = x.getAttribute('data-mode') === 'business';
        x.classList.toggle('is-on', on);
        x.setAttribute('aria-checked', on ? 'true' : 'false');
      });
      if ($('ghModeHelp')) $('ghModeHelp').textContent = MODE_HELP.business;
    }
    if ($('ghInviteNote')) {
      $('ghInviteNote').hidden = false;
      $('ghInviteNote').textContent = '招待リンクで開きました。' + (inv.mode === 'business' ? '共同事業・取引先' : '夫婦・カップル')
        + 'モードで、A（送った人）の命式がすでに入っています。B（相手）の生年月日だけ入れれば、すぐ計算できます。';
    }
    setView('gunghap');
    track('invite_open', { mode: inv.mode });
    setTimeout(function () {
      /* 초대 안내는 폼 첫 줄에 있으므로 폼 머리로 내려가면 함께 보인다 */
      var target = $('ghForm');
      if (!target) return;
      var y = target.getBoundingClientRect().top + window.pageYOffset - 76;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      /* B 칸에 자동 포커스를 주면 모바일 브라우저가 그 칸까지 스크롤해
         정작 '초대 링크로 열렸어요' 안내가 화면 밖으로 밀린다 — 포커스는 두지 않는다. */
    }, 120);
    return true;
  }

  /* ---------- 초기화 ---------- */
  state.unlocked = isFreeOpen() || savedUnlocked();
  setUnlocked(state.unlocked);
  setView('solo');
  applyInvite();

  window.GunghapUI = {
    state: state,
    setView: setView,
    render: render,
    prefillA: prefillA,
    isActive: function () { return state.view === 'gunghap'; }
  };
})();
