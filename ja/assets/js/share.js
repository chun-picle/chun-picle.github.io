/* ============================================================
 * 월령 · 공유·초대 링크 (share.js)
 *  - 1인 리포트: "내 돈사주 팩폭 한 줄" 복사 / X 공유
 *  - 1인 리포트: 내 생년월일시·성별을 담은 돈궁합 초대 링크 (?a=…)
 *  - 2인 궁합: 결과 요약 복사 / X 공유
 *  - 카카오톡 공유: 앱 키 없이 OS 공유 시트(navigator.share) 또는 문구+링크 복사
 *  - 계산과 무관한 순수 함수만 둔다(DOM 없음) → tests/test_share.js로 검증.
 *  - 초대 링크에는 생년월일이 담기므로, 화면에서는 개인정보 안내를 함께 보여 준다.
 * ============================================================ */
(function (root) {
  'use strict';

  var BASE_URL = 'https://wolryeong-saju.vercel.app/ja/';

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

  /* 초대 링크 문구 — 연인·친구·동업자에게 그대로 던질 수 있는 한 덩어리
     url을 비우면 링크 없이 본문만 돌려준다(공유 시트에 링크를 따로 넘길 때). */
  function inviteText(url, mode) {
    var link = url ? ' 👉 ' + url : '';
    if (normMode(mode) === 'business') {
      return '私と一緒に仕事をしたら、お金は増える？それとも漏れる穴になる？\n'
        + '私の四柱推命はもう入れてあるよ。あなたの誕生日を入れるだけで、二人のお金の相性がすぐ出る' + link;
    }
    return '私と結婚（共同事業）したら、お金は増える？それとも漏れる穴になる？\n'
      + '私の四柱推命はもう入れてあるよ。あなたの誕生日を入れるだけで、すぐ確認できる' + link;
  }

  /* 1인 리포트 팩폭 한 줄 — url을 주면 뒤에 붙는다(미리보기에서는 url 없이). */
  function soloQuote(o) {
    o = o || {};
    var ilju = o.ilju ? String(o.ilju) : '私の四柱推命';
    /* 일주는 갑자일주 → 甲子日柱 로 표시 (이미 일본어 표기면 그대로) */
    if (/^[가-힣]{2}일주$/.test(ilju)) ilju = JA.pillar(ilju.slice(0, 2)) + '日柱';
    var kw = o.keyword ? '2027年のお金のキーワードは「' + JA.t(String(o.keyword)) + '」' : '2027年のお金の流れ';
    var line = '私のお金の四柱推命、核心の一言 — ' + ilju + '、' + kw
      + '。お金がどこから漏れるかまで出てくる。';
    var body = line + ' 私と結婚・共同事業したらお金が増えるか、確認してくれる人？';
    return o.url ? body + ' 👉 ' + o.url : body;
  }

  /* 2인 궁합 결과 요약 — 점수·구간만. 생년월일은 넣지 않는다. */
  function gunghapSummary(o) {
    o = o || {};
    var score = (o.score == null ? '' : String(o.score));
    var band = o.band ? JA.t(String(o.band)) : '';
    var head = '私たち二人のお金の相性 ' + score + '点' + (band ? '・' + band : '');
    var tail = normMode(o.mode) === 'business'
      ? ' 一緒に仕事をしたらお金が集まる組み合わせか、漏れる穴はどこかまで出てくる。あなたの仕事相手とも確認してみて'
      : ' 結婚したらお金が集まる組み合わせか、漏れる穴はどこかまで出てくる。あなたのカップルでも確認してみて';
    var body = head + '。' + tail;
    return o.url ? body + ' 👉 ' + o.url : body;
  }

  /* X(트위터) 인텐트 — 텍스트에 링크를 넣고 url 파라미터는 쓰지 않는다(중복 방지) */
  function xIntent(text) {
    return 'https://x.com/intent/tweet?text=' + encodeURIComponent(String(text || ''));
  }

  /* ---------- 카카오톡 공유 (앱 키 없이) ----------
     카카오 SDK·앱 키 없이도 동작하도록 두 갈래로 나눈다.
       · 모바일: navigator.share(OS 공유 시트)에 title/text/url을 넘긴다.
       · PC·미지원: 문구+링크를 클립보드에 복사해 채팅창에 붙여넣게 안내한다.
     링크를 붙여넣으면 og:title·og:description·assets/og-cover.png로 카드가 뜬다.
     text에는 링크를 넣지 않고 url로 따로 넘겨, 공유 시트에서 링크가 두 번 찍히지 않게 한다. */
  var KAKAO_TITLE = '月霊四柱（ウォルリョン）・お金の四柱推命';

  function kakaoPayload(o) {
    o = o || {};
    var title = o.title ? String(o.title) : KAKAO_TITLE;
    var text = String(o.text == null ? '' : o.text).replace(/\s+$/, '');
    var url = String(o.url == null ? '' : o.url).trim();
    if (!text) text = title;
    var clipboard = url && text.indexOf(url) < 0 ? text + '\n👉 ' + url : text;
    return { title: title, text: text, url: url, clipboard: clipboard };
  }

  /* navigator.share 지원 여부 — 인자로 navigator를 받아 검사만 한다(테스트용) */
  function canNativeShare(nav) {
    var n = nav || (typeof navigator !== 'undefined' ? navigator : null);
    return !!(n && typeof n.share === 'function');
  }

  /* 모바일 브라우저인지 — 공유 시트는 모바일에서만 쓴다.
     PC 크롬도 navigator.share가 있지만 윈도우 공유 창에는 카톡이 없어 막다른 길이 되므로,
     PC에서는 문구+링크 복사 폴백으로 보낸다. */
  function isMobileBrowser(nav) {
    var n = nav || (typeof navigator !== 'undefined' ? navigator : null);
    if (!n) return false;
    var ua = String(n.userAgent || '');
    if (/Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(ua)) return true;
    if (n.maxTouchPoints > 1) {
      if (typeof window === 'undefined' || !window.matchMedia) return true;
      try { return window.matchMedia('(pointer: coarse)').matches; } catch (e) { return false; }
    }
    return false;
  }

  /* PC에서 클립보드로 복사했을 때 띄우는 안내 */
  function kakaoCopyMessage() {
    return '共有用の文章＋リンクをコピーしました！LINEやメッセージに貼り付けると、カードが自動で表示されます。';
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
    kakaoPayload: kakaoPayload,
    canNativeShare: canNativeShare,
    isMobileBrowser: isMobileBrowser,
    kakaoCopyMessage: kakaoCopyMessage,
    readInvite: readInvite
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.WolryeongShare = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
