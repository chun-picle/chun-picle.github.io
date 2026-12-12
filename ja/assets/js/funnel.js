/* ============================================================
 * 월령 · 입력 퍼널 (funnel.js)
 *  - 결과 직전 1.5~2초 개인화 도발 티저
 *  - 티저 문구는 순수 함수(teaserLines)로 만들어 테스트한다
 *  - 계산은 SajuCore/Gunghap 엔진을 그대로 쓰고, 여기서는 문구만 만든다
 * ============================================================ */
(function (root) {
  'use strict';

  var HAN = { 목: '木', 화: '火', 토: '土', 금: '金', 수: '水' };

  var JA = root.WolryeongJA || {
    el: function (v) { return v; }, elYomi: function (v) { return v; },
    tenGod: function (v) { return v; }, stem: function (v) { return v; },
    branch: function (v) { return v; }, pillar: function (v) { return v; },
    animal: function (v) { return v; }, unsung: function (v) { return v; },
    strength: function (v) { return v; }, gyeok: function (v) { return v; },
    pos: function (v) { return v; }, sinsal: function (v) { return v; },
    relation: function (v) { return v; }, monthName: function (v) { return v; },
    kanji: function (v) { return v; }, t: function (v) { return v; }
  };
  var TEASER_MS = 2100;

  function track(name, data) {
    try { if (typeof root.wolryeongTrack === 'function') root.wolryeongTrack(name, data); } catch (e) {}
  }

  /* 그 사주에서 가장 얇은 오행 — 화면의 '부족한 기운'과 같은 값 */
  function leastOf(core) {
    try {
      if (root.Gunghap && typeof root.Gunghap.weakestElement === 'function') {
        return root.Gunghap.weakestElement(core);
      }
    } catch (e) {}
    return null;
  }

  /* 입력값 → 티저에 쓸 최소 정보. 계산 실패 시 null */
  function preview(data, gender) {
    if (!data || !root.SajuCore) return null;
    try {
      var core = root.SajuCore.compute({
        year: data.year, month: data.month, day: data.day,
        hour: data.timeUnknown ? null : data.hour,
        minute: data.timeUnknown ? null : data.minute,
        timeUnknown: !!data.timeUnknown,
        gender: gender || null,
        applyDST: !(root.CONFIG && root.CONFIG.applyKoreanDST === false)
      });
      var least = leastOf(core);
      return {
        year: data.year,
        ilju: core.pillarName.day.name + '일주',
        least: least,
        leastHan: least ? (HAN[least] || '') : '',
        leastCount: least && core.counts ? core.counts[least] : 0,
        timeUnknown: !!data.timeUnknown,
        gender: gender || 'f'
      };
    } catch (e) {
      return null;
    }
  }

  /* 티저 3줄 — 사용자의 실제 연도·일주·부족한 오행을 그대로 넣는다.
     양도사·냥도사 듀오가 한 줄씩 번갈아 말한다 (성별 무관). */
  function teaserLines(o) {
    o = o || {};
    var year = o.year ? String(o.year) : '';
    var ilju = o.ilju ? String(o.ilju) : '';
    /* 일주는 갑자일주 → 甲子日柱 로 표시 (이미 일본어 표기면 그대로) */
    if (/^[가-힣]{2}일주$/.test(ilju)) ilju = JA.pillar(ilju.slice(0, 2)) + '日柱';
    else if (/^[가-힣]{2}$/.test(ilju)) ilju = JA.pillar(ilju) + '日柱';

    var first = 'ヤンドサ： ' + (year ? year + '年生まれの' : '') +
      (ilju ? ilju + 'だね。' : '') + 'お金の福を見に来たんだね？';

    var second = 'ニャンドサ： ';
    if (o.least) {
      var elDisp = JA.el(o.least);
      if (elDisp === o.least && o.leastHan) elDisp = o.leastHan;
      second += (o.leastCount || 0) === 0
        ? elDisp + 'の気がひとつもない。'
        : elDisp + 'の気が' + o.leastCount + 'つだけ。';
    }
    second += 'お金がどこから漏れるか、はっきり見えるけど…';

    var third = o.timeUnknown
      ? 'ニャンドサ： 出生時刻は分からないんだね。その分だけ見てあげる。'
      : 'ヤンドサ： ちょっと待っててね。福袋（ふくぶくろ）を開けているところだよ。';

    return [first, second, third];
  }

  /* ---------- 티저 오버레이 ---------- */
  var timer = null;
  var doneFn = null;
  var open = false;

  function box() { return document.getElementById('teaser'); }

  function finish(skipped) {
    if (!open) return;
    open = false;
    clearTimeout(timer);
    timer = null;
    var el = box();
    if (el) {
      el.classList.remove('is-on');
      setTimeout(function () {
        if (!open && el) el.hidden = true;
      }, 240);
    }
    document.body.classList.remove('is-teasing');
    if (skipped) track('teaser_skip', {});
    var fn = doneFn;
    doneFn = null;
    if (fn) fn();
  }

  function showTeaser(o, onDone) {
    var el = box();
    if (!el) { if (onDone) onDone(); return; }
    var lines = teaserLines(o);
    var ids = ['teaserL1', 'teaserL2', 'teaserL3'];
    for (var i = 0; i < ids.length; i++) {
      var n = document.getElementById(ids[i]);
      if (n) n.textContent = lines[i] || '';
    }
    /* 애니메이션을 다시 틀기 위해 클래스를 한 번 뗀다 */
    el.classList.remove('is-on');
    el.hidden = false;
    document.body.classList.add('is-teasing');
    open = true;
    doneFn = onDone || null;
    /* 강제 리플로우 후 is-on → 줄별 등장 애니메이션 재시작 */
    void el.offsetWidth;
    el.classList.add('is-on');
    var skip = document.getElementById('teaserSkip');
    if (skip) { try { skip.focus({ preventScroll: true }); } catch (e) {} }
    track('teaser_shown', { year: o && o.year, ilju: o && o.ilju });
    clearTimeout(timer);
    timer = setTimeout(function () { finish(false); }, TEASER_MS);
  }

  function bind() {
    var skip = document.getElementById('teaserSkip');
    if (skip) skip.addEventListener('click', function () { finish(true); });
    document.addEventListener('keydown', function (e) {
      if (open && (e.key === 'Escape' || e.key === 'Enter')) {
        e.preventDefault();
        finish(true);
      }
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bind);
    } else {
      bind();
    }
  }

  var API = {
    TEASER_MS: TEASER_MS,
    preview: preview,
    teaserLines: teaserLines,
    showTeaser: showTeaser,
    hideTeaser: function () { finish(false); },
    isOpen: function () { return open; }
  };

  root.WolryeongFunnel = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
