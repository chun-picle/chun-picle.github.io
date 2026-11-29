/* ============================================================
 * 월령 · 스텝형 대화 입력 위자드 (wizard.js)
 *  - 1인 사주 입력을 한 단계씩: 성별 → 생년월일(양/음) → 시각 → 돈 고민
 *  - 상단 진행 표시줄 · ← 이전 · Enter로 다음 단계
 *  - 음력 생일은 lunar.js로 양력 변환해 #birthDate에 넣는다(계산은 늘 양력)
 *  - 인트로 웹툰의 CTA와 연결한다
 * ============================================================ */
(function (root) {
  'use strict';

  var doc = document;
  var $ = function (id) { return doc.getElementById(id); };
  var form = $('birthForm');
  if (!form) return;

  var L = root.WolryeongLunar || null;
  var steps = Array.prototype.slice.call(form.querySelectorAll('.wiz-step'));
  var total = steps.length || 4;
  var cur = 1;
  var cal = 'solar';
  var LABELS = ['성별', '생년월일', '출생 시각', '돈 고민'];

  function track(name, data) {
    try { if (typeof root.wolryeongTrack === 'function') root.wolryeongTrack(name, data); } catch (e) {}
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

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* ---------- 단계 이동 ---------- */
  function render() {
    steps.forEach(function (s, i) {
      var n = i + 1;
      var on = n === cur;
      s.hidden = !on;
      s.classList.toggle('is-on', on);
    });
    var fill = $('wizFill');
    if (fill) fill.style.width = Math.round(cur / total * 100) + '%';
    var no = $('wizCount');
    if (no) no.textContent = '0' + cur + ' / 0' + total;
    var label = $('wizLabel');
    if (label) label.textContent = 'STEP ' + cur + ' · ' + (LABELS[cur - 1] || '');
    /* 단계가 바뀌면 그 단계의 첫 입력으로 포커스를 옮긴다(모바일 키보드 자동 노출은 피한다) */
    try {
      var focusEl = steps[cur - 1].querySelector('input:not([type=checkbox]):not([disabled]), select');
      if (focusEl && root.matchMedia && root.matchMedia('(min-width: 720px)').matches) {
        focusEl.focus({ preventScroll: true });
      }
    } catch (e) {}
  }

  function validate(n) {
    if (n === 2 && !$('birthDate').value) {
      toast('생년월일을 넣어 주세요.');
      if (cal === 'lunar' && $('lunarYear')) $('lunarYear').focus(); else if ($('birthDate')) $('birthDate').focus();
      return false;
    }
    return true;
  }

  function setStep(n) {
    if (n < 1) n = 1;
    if (n > total) n = total;
    cur = n;
    render();
    track('wizard_step', { step: cur });
  }

  function next() {
    if (!validate(cur)) return false;
    if (cur >= total) return false;
    setStep(cur + 1);
    return true;
  }

  function back() {
    if (cur > 1) setStep(cur - 1);
  }

  /* ---------- 음력 입력 ---------- */
  function fillYears() {
    var sel = $('lunarYear');
    if (!sel || !L || sel.options.length) return;
    var html = '';
    for (var y = L.YEAR_MAX; y >= L.YEAR_MIN; y--) {
      html += '<option value="' + y + '">' + y + '년</option>';
    }
    sel.innerHTML = html;
    sel.value = '1995';
  }

  function currentLunar() {
    var y = parseInt($('lunarYear').value, 10);
    var mv = $('lunarMonth').value;
    var d = parseInt($('lunarDay').value, 10);
    var leap = /L$/.test(mv);
    var m = parseInt(mv, 10);
    return { y: y, m: m, d: d, leap: leap };
  }

  function fillMonths(preferValue) {
    var y = parseInt($('lunarYear').value, 10);
    var sel = $('lunarMonth');
    if (!sel || !L) return;
    var keep = preferValue || sel.value;
    var html = '';
    for (var m = 1; m <= 12; m++) {
      html += '<option value="' + m + '">' + m + '월</option>';
      if (L.leapMonth(y) === m) {
        html += '<option value="' + m + 'L">윤' + m + '월</option>';
      }
    }
    sel.innerHTML = html;
    if (keep && sel.querySelector('option[value="' + keep + '"]')) sel.value = keep;
    else sel.value = '1';
    fillDays();
  }

  function fillDays() {
    var v = currentLunar();
    var sel = $('lunarDay');
    if (!sel || !L) return;
    var max = L.monthDays(v.y, v.m, v.leap) || 29;
    var keep = parseInt(sel.value, 10) || 1;
    var html = '';
    for (var d = 1; d <= max; d++) html += '<option value="' + d + '">' + d + '일</option>';
    sel.innerHTML = html;
    sel.value = String(Math.min(keep, max));
    convert();
  }

  function convert() {
    var note = $('lunarNote');
    var dateInput = $('birthDate');
    if (cal !== 'lunar' || !L) return;
    var v = currentLunar();
    var solar = L.lunarToSolar(v.y, v.m, v.d, v.leap);
    if (!solar) {
      if (dateInput) dateInput.value = '';
      if (note) note.textContent = '그 해에는 그 달이 없습니다. 윤달·날짜를 다시 확인해 주세요.';
      return;
    }
    if (dateInput) dateInput.value = solar.year + '-' + pad(solar.month) + '-' + pad(solar.day);
    if (note) {
      note.innerHTML = '음력 <b>' + v.y + '.' + (v.leap ? '윤' : '') + v.m + '.' + v.d +
        '</b> → 양력 <b>' + solar.year + '.' + pad(solar.month) + '.' + pad(solar.day) +
        '</b>로 계산합니다.';
    }
  }

  function setCal(mode) {
    cal = mode === 'lunar' ? 'lunar' : 'solar';
    Array.prototype.forEach.call(form.querySelectorAll('.wiz-cal .seg'), function (b) {
      var on = b.getAttribute('data-cal') === cal;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    var solarBox = $('wizSolar'), lunarBox = $('wizLunar');
    if (solarBox) solarBox.hidden = cal === 'lunar';
    if (lunarBox) lunarBox.hidden = cal !== 'lunar';
    if (cal === 'lunar') {
      fillYears();
      /* 지금 양력 값이 있으면 그 날짜의 음력으로 맞춰 둔다 */
      var dv = $('birthDate').value;
      if (dv && L) {
        var p = dv.split('-').map(Number);
        var lu = L.solarToLunar(p[0], p[1], p[2]);
        if (lu) {
          $('lunarYear').value = String(lu.year);
          fillMonths(lu.leap ? lu.month + 'L' : String(lu.month));
          $('lunarDay').value = String(lu.day);
        }
      } else {
        fillMonths();
      }
      convert();
    }
    track('calendar_type', { type: cal });
  }

  /* ---------- 바인딩 ---------- */
  Array.prototype.forEach.call(form.querySelectorAll('.wiz-next'), function (b) {
    b.addEventListener('click', function () {
      if (validate(cur)) next();
    });
  });
  Array.prototype.forEach.call(form.querySelectorAll('.wiz-back'), function (b) {
    b.addEventListener('click', function () { back(); });
  });
  Array.prototype.forEach.call(form.querySelectorAll('.wiz-cal .seg'), function (b) {
    b.addEventListener('click', function () { setCal(b.getAttribute('data-cal')); });
  });

  ['lunarYear', 'lunarMonth', 'lunarDay'].forEach(function (id) {
    var el = $(id);
    if (!el) return;
    el.addEventListener('change', function () {
      if (id === 'lunarYear') { fillMonths(); return; }
      if (id === 'lunarMonth') { fillDays(); return; }
      convert();
    });
  });

  /* Enter — 마지막 단계가 아니면 제출하지 않고 다음 단계로 */
  form.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var t = e.target;
    if (t && (t.tagName === 'TEXTAREA' || t.type === 'submit' || t.tagName === 'BUTTON')) return;
    if (cur < total) {
      e.preventDefault();
      next();
    }
  });

  /* ---------- 인트로 웹툰 CTA ---------- */
  function scrollToEl(el, offset) {
    if (!el) return;
    var y = el.getBoundingClientRect().top + root.pageYOffset - (offset || 72);
    root.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
  }

  var soloBtn = $('wtSoloBtn');
  if (soloBtn) soloBtn.addEventListener('click', function () {
    track('intro_cta', { to: 'solo' });
    setStep(1);
    scrollToEl(form, 70);
  });

  var ghBtn = $('wtGhBtn');
  if (ghBtn) ghBtn.addEventListener('click', function () {
    track('intro_cta', { to: 'gunghap' });
    if (root.GunghapUI && root.GunghapUI.setView) root.GunghapUI.setView('gunghap');
    scrollToEl($('ghForm'), 70);
  });

  var skipBtn = $('wtSkipBtn');
  if (skipBtn) skipBtn.addEventListener('click', function () {
    track('intro_skip', {});
    scrollToEl(form, 70);
  });

  /* 친구가 보낸 돈궁합 초대 링크(?a=…)로 들어오면 웹툰을 접고 곧장 B 입력으로 */
  try {
    if (/[?&]a=/.test(root.location.search)) {
      doc.documentElement.classList.add('is-invite');
    }
  } catch (e) {}

  /* ---------- 초기화 ---------- */
  fillYears();
  setStep(1);

  /* 웹툰이 화면 위쪽을 덮고 있는 동안은 상단바를 밤색으로 (크림색 띠가 첫인상을 끊지 않게) */
  var topbar = doc.querySelector('.topbar');
  var webtoon = doc.querySelector('.webtoon');
  function updateTopbarTone() {
    if (!topbar) return;
    if (!webtoon || doc.documentElement.classList.contains('is-invite')) {
      topbar.classList.remove('is-night');
      return;
    }
    var bottom = webtoon.getBoundingClientRect().bottom;
    topbar.classList.toggle('is-night', bottom > 72);
  }
  root.addEventListener('scroll', updateTopbarTone, { passive: true });
  root.addEventListener('resize', updateTopbarTone);
  updateTopbarTone();

  var API = {
    setStep: setStep,
    next: next,
    back: back,
    reset: function () { setStep(1); },
    current: function () { return cur; },
    total: total,
    isComplete: function () { return cur >= total; },
    calendarType: function () { return cal; },
    toast: toast
  };
  root.WolryeongWizard = API;
})(typeof window !== 'undefined' ? window : this);
