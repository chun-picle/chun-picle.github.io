/* ============================================================
 * 월령 · 공유·초대 링크 (share.js)
 *  - 1인 리포트: "내 돈사주 팩폭 한 줄" 복사 / X 공유
 *  - 1인 리포트: 내 생년월일시·성별을 담은 돈궁합 초대 링크 (?a=…)
 *  - 2인 궁합: 결과 요약 복사 / X 공유
 *  - 계산과 무관한 순수 함수만 둔다(DOM 없음) → tests/test_share.js로 검증.
 *  - 초대 링크에는 생년월일이 담기므로, 화면에서는 개인정보 안내를 함께 보여 준다.
 * ============================================================ */
(function (root) {
  'use strict';

  var BASE_URL = 'https://wolryeong-saju.vercel.app/';

  function pad2(n) {
    n = Number(n);
    return (n < 10 ? '0' : '') + n;
  }

  function isInt(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v; }

  /* ---------- 초대 코드 ----------
     형식: 19900325-1530-f   (시각을 모르면 19900325-f)
     앞 8자리 생년월일, 가운데 4자리 24시간 HHMM, 끝 한 글자 성별(f/m). */
  function encodePerson(p) {
    if (!p) return '';
    var y = Number(p.year), mo = Number(p.month), d = Number(p.day);
    if (!isInt(y) || !isInt(mo) || !isInt(d)) return '';
    if (y < 1920 || y > 2040 || mo < 1 || mo > 12 || d < 1 || d > 31) return '';
    var g = p.gender === 'm' ? 'm' : 'f';
    var unknown = !!p.timeUnknown || p.hour == null || p.hour === '';
    if (unknown) return '' + y + pad2(mo) + pad2(d) + '-' + g;
    var h = Number(p.hour), mi = Number(p.minute == null ? 0 : p.minute);
    if (!isInt(h) || !isInt(mi) || h < 0 || h > 23 || mi < 0 || mi > 59) return '';
    return '' + y + pad2(mo) + pad2(d) + '-' + pad2(h) + pad2(mi) + '-' + g;
  }

  function decodePerson(code) {
    var s = String(code == null ? '' : code).trim();
    var m = /^(\d{4})(\d{2})(\d{2})(?:-(\d{2})(\d{2}))?-([fm])$/.exec(s);
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (y < 1920 || y > 2040 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var unknown = m[4] == null;
    var h = unknown ? null : Number(m[4]);
    var mi = unknown ? null : Number(m[5]);
    if (!unknown && (h > 23 || mi > 59)) return null;
    return {
      year: y, month: mo, day: d,
      hour: h, minute: mi,
      timeUnknown: unknown,
      gender: m[6]
    };
  }

  function normMode(mode) { return mode === 'business' ? 'business' : 'lover'; }

  /* 초대 링크 — 받는 사람이 열면 A(내 쪽) 입력이 자동으로 채워지고 2인 궁합 화면이 열린다. */
  function inviteUrl(p, mode, base) {
    var code = encodePerson(p);
    if (!code) return base || BASE_URL;
    var b = base || BASE_URL;
    if (b.indexOf('?') < 0 && !/\/$/.test(b) && !/\.[a-z0-9]+$/i.test(b)) b += '/';
    return b + '?a=' + code + (normMode(mode) === 'business' ? '&m=business' : '') + '#ghForm';
  }

  /* 초대 링크 문구 — 연인·친구·동업자에게 그대로 던질 수 있는 한 덩어리 */
  function inviteText(url, mode) {
    if (normMode(mode) === 'business') {
      return '나랑 동업하면 돈 벌까, 아니면 돈 새는 구멍일까?\n'
        + '내 사주는 이미 넣어놨음. 네 생일만 넣으면 우리 돈궁합 바로 나옴 👉 ' + url;
    }
    return '나랑 결혼(동업)하면 돈 벌까, 아니면 돈 새는 구멍일까?\n'
      + '내 사주는 이미 넣어놨음. 네 생일만 넣으면 바로 확인됨 👉 ' + url;
  }

  /* 1인 리포트 팩폭 한 줄 — url을 주면 뒤에 붙는다(미리보기에서는 url 없이). */
  function soloQuote(o) {
    o = o || {};
    var ilju = o.ilju ? String(o.ilju) : '내 사주';
    var kw = o.keyword ? "2027년 돈 키워드는 '" + o.keyword + "'" : '2027년 돈 흐름';
    var line = '내 돈사주 팩폭 — ' + ilju + ', ' + kw
      + '. 돈이 어디로 새는지까지 찍혀 나옴.';
    var body = line + ' 나랑 결혼·동업하면 돈 버는지 확인시켜 줄 사람?';
    return o.url ? body + ' 👉 ' + o.url : body;
  }

  /* 2인 궁합 결과 요약 — 점수·구간만. 생년월일은 넣지 않는다. */
  function gunghapSummary(o) {
    o = o || {};
    var score = (o.score == null ? '' : String(o.score));
    var band = o.band ? String(o.band) : '';
    var head = '우리 둘 돈궁합 ' + score + '점' + (band ? ' · ' + band : '');
    var tail = normMode(o.mode) === 'business'
      ? ' 동업하면 돈이 붙는 조합인지, 새는 구멍이 어딘지까지 나옴. 너희 동업자도 확인해 봐'
      : ' 결혼하면 돈이 붙는 조합인지, 새는 구멍이 어딘지까지 나옴. 너희 커플도 확인해 봐';
    var body = head + '.' + tail;
    return o.url ? body + ' 👉 ' + o.url : body;
  }

  /* X(트위터) 인텐트 — 텍스트에 링크를 넣고 url 파라미터는 쓰지 않는다(중복 방지) */
  function xIntent(text) {
    return 'https://x.com/intent/tweet?text=' + encodeURIComponent(String(text || ''));
  }

  /* ?a=…&m=… 읽기 */
  function readInvite(search) {
    var s = String(search == null ? '' : search).replace(/^\?/, '');
    if (!s) return null;
    var a = '', m = '';
    s.split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      var k = i < 0 ? kv : kv.slice(0, i);
      var v = i < 0 ? '' : kv.slice(i + 1);
      if (k === 'a') a = decodeURIComponent(v);
      else if (k === 'm') m = decodeURIComponent(v);
    });
    var p = decodePerson(a);
    if (!p) return null;
    return { person: p, mode: normMode(m) };
  }

  var api = {
    BASE_URL: BASE_URL,
    encodePerson: encodePerson,
    decodePerson: decodePerson,
    inviteUrl: inviteUrl,
    inviteText: inviteText,
    soloQuote: soloQuote,
    gunghapSummary: gunghapSummary,
    xIntent: xIntent,
    readInvite: readInvite
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.WolryeongShare = api;
})(typeof window !== 'undefined' ? window : this);
