/* ============================================================
 * 월령 · 공유·초대 링크 검증 테스트 (tests/test_share.js)
 * 실행: python3 tests/run_tests.py
 *
 *  - 생년월일시·성별 → 초대 코드 → 다시 사람 정보 (왕복 일치)
 *  - 시각 모름 입력도 코드·복원이 된다
 *  - 잘못된 코드(범위 밖·형식 오류)는 null
 *  - 초대 링크에 ?a=…·#ghForm 이 들어가고, 동업 모드면 &m=business
 *  - 공유 문구 톤: 결혼/동업·돈 새는 구멍·링크 포함
 *  - 2인 궁합 요약 문구에 점수·구간은 있고 생년월일은 없다
 *  - X 인텐트는 텍스트만 인코딩해 담는다
 *  - 카카오톡 공유 페이로드: 공유 시트용 본문에는 링크가 없고, 클립보드에는 링크가 붙는다(중복 없이)
 * ============================================================ */
(function () {
  var out = [];
  var fail = 0;

  function check(label, actual, expected) {
    var ok = actual === expected;
    if (!ok) fail++;
    out.push((ok ? 'PASS' : 'FAIL') + ' | ' + label + ' | 기대 ' + expected + ' / 실제 ' + actual);
  }
  function ok(label, cond) {
    if (!cond) fail++;
    out.push((cond ? 'PASS' : 'FAIL') + ' | ' + label);
  }

  var S = WolryeongShare;

  /* ---- 1. 초대 코드 왕복 ---- */
  var A = { year: 1990, month: 3, day: 25, hour: 15, minute: 30, timeUnknown: false, gender: 'm' };
  check('초대 코드 형식', S.encodePerson(A), '19900325-1530-m');

  var back = S.decodePerson(S.encodePerson(A));
  check('복원 연도', back.year, 1990);
  check('복원 월', back.month, 3);
  check('복원 일', back.day, 25);
  check('복원 시', back.hour, 15);
  check('복원 분', back.minute, 30);
  check('복원 성별', back.gender, 'm');
  check('복원 시각 모름 아님', back.timeUnknown, false);

  /* 한 자리 월·일·시도 0으로 채운다 */
  var B = { year: 1992, month: 8, day: 4, hour: 9, minute: 5, timeUnknown: false, gender: 'f' };
  check('한 자리 패딩', S.encodePerson(B), '19920804-0905-f');

  /* ---- 2. 시각 모름 ---- */
  var C = { year: 1987, month: 12, day: 1, hour: null, minute: null, timeUnknown: true, gender: 'f' };
  check('시각 모름 코드', S.encodePerson(C), '19871201-f');
  var cb = S.decodePerson('19871201-f');
  check('시각 모름 복원', cb.timeUnknown, true);
  check('시각 모름 시 없음', cb.hour, null);

  /* ---- 3. 잘못된 코드 ---- */
  check('빈 코드', S.decodePerson(''), null);
  check('형식 오류', S.decodePerson('hello'), null);
  check('연도 범위 밖', S.decodePerson('18990325-1530-f'), null);
  check('월 범위 밖', S.decodePerson('19901325-1530-f'), null);
  check('시 범위 밖', S.decodePerson('19900325-2530-f'), null);
  check('성별 없음', S.decodePerson('19900325-1530'), null);
  check('범위 밖 인코딩 거부', S.encodePerson({ year: 1800, month: 1, day: 1, gender: 'f' }), '');

  /* ---- 4. 초대 링크 ---- */
  var url = S.inviteUrl(A, 'lover');
  ok('초대 링크 ?a= 포함', url.indexOf('?a=19900325-1530-m') >= 0);
  ok('초대 링크 #ghForm', url.indexOf('#ghForm') >= 0);
  ok('초대 링크 기본 도메인', url.indexOf('https://wolryeong-saju.vercel.app/') === 0);
  ok('커플 모드는 m 파라미터 없음', url.indexOf('m=business') < 0);
  ok('동업 초대 링크 m=business', S.inviteUrl(A, 'business').indexOf('&m=business') >= 0);
  ok('커스텀 base 사용', S.inviteUrl(A, 'lover', 'https://example.com/').indexOf('https://example.com/?a=') === 0);
  check('사람 정보 없으면 기본 URL', S.inviteUrl(null, 'lover', 'https://example.com/'), 'https://example.com/');

  /* ---- 5. 초대 문구 톤 ---- */
  var it = S.inviteText(url, 'lover');
  ok('초대 문구에 결혼', it.indexOf('결혼') >= 0);
  ok('초대 문구에 동업', it.indexOf('동업') >= 0);
  ok('초대 문구에 돈 새는 구멍', it.indexOf('돈 새는 구멍') >= 0);
  ok('초대 문구에 링크', it.indexOf(url) >= 0);
  ok('초대 문구에 생일만 넣으라는 말', it.indexOf('생일만') >= 0);
  ok('동업 초대 문구', S.inviteText(url, 'business').indexOf('동업하면 돈 벌까') >= 0);
  var itNoUrl = S.inviteText('', 'lover');
  ok('링크 없는 초대 본문: http 없음', itNoUrl.indexOf('http') < 0);
  ok('링크 없는 초대 본문: 👉 없음', itNoUrl.indexOf('👉') < 0);
  ok('링크 없는 초대 본문: 결혼·동업 유지', itNoUrl.indexOf('결혼') >= 0 && itNoUrl.indexOf('동업') >= 0);

  /* ---- 6. 1인 팩폭 한 줄 ---- */
  var q = S.soloQuote({ ilju: '기축일주', keyword: '계약서를 의심하라', url: url });
  ok('팩폭에 일주', q.indexOf('기축일주') >= 0);
  ok('팩폭에 키워드', q.indexOf('계약서를 의심하라') >= 0);
  ok('팩폭에 링크', q.indexOf(url) >= 0);
  ok('미리보기에는 링크 없음', S.soloQuote({ ilju: '기축일주', keyword: 'x' }).indexOf('http') < 0);
  ok('키워드 없어도 문구 생성', S.soloQuote({ ilju: '갑자일주' }).length > 10);

  /* ---- 7. 2인 요약 문구 ---- */
  var g = S.gunghapSummary({ score: 78, band: '재물 상승 동맹', mode: 'lover', url: url });
  ok('궁합 요약에 점수', g.indexOf('78점') >= 0);
  ok('궁합 요약에 구간', g.indexOf('재물 상승 동맹') >= 0);
  ok('궁합 요약에 링크', g.indexOf(url) >= 0);
  ok('궁합 요약에 생년월일 없음', !/\d{4}[.\-/]\d{2}/.test(g.split(' 👉 ')[0]));
  ok('궁합 요약에 결혼', g.indexOf('결혼') >= 0);
  ok('동업 요약에 동업자', S.gunghapSummary({ score: 61, band: '주의', mode: 'business' }).indexOf('동업자') >= 0);

  /* ---- 8. X 인텐트 ---- */
  var x = S.xIntent('테스트 문구');
  check('X 인텐트 주소', x, 'https://x.com/intent/tweet?text=' + encodeURIComponent('테스트 문구'));
  ok('X 인텐트 인코딩', S.xIntent('a&b c').indexOf('a%26b%20c') >= 0);

  /* ---- 9. ?a=… 읽기 ---- */
  var inv = S.readInvite('?a=19900325-1530-m&m=business');
  ok('readInvite 인식', !!inv);
  check('readInvite 성별', inv.person.gender, 'm');
  check('readInvite 모드', inv.mode, 'business');
  check('readInvite 잘못된 코드', S.readInvite('?a=bad'), null);
  check('readInvite 빈 쿼리', S.readInvite(''), null);

  /* ---- 10. 카카오톡 공유 페이로드 ---- */
  var kp = S.kakaoPayload({ title: '나랑 결혼·동업하면 돈 벌까?', text: itNoUrl, url: url });
  check('카톡 제목 그대로', kp.title, '나랑 결혼·동업하면 돈 벌까?');
  ok('카톡 공유 본문에는 링크 없음', kp.text.indexOf('http') < 0);
  check('카톡 url 필드', kp.url, url);
  ok('카톡 클립보드에 링크 붙음', kp.clipboard.indexOf(url) >= 0);
  ok('카톡 클립보드에 본문 유지', kp.clipboard.indexOf('생일만') >= 0);
  check('카톡 클립보드 링크는 한 번', kp.clipboard.split(url).length - 1, 1);

  /* 본문에 이미 링크가 있으면 두 번 붙이지 않는다 */
  var kp2 = S.kakaoPayload({ text: it, url: url });
  check('이미 링크 있는 본문은 그대로', kp2.clipboard, it);
  check('카톡 기본 제목', S.kakaoPayload({ text: 'x' }).title, '월령 · 돈사주');
  check('본문 없으면 제목으로 대체', S.kakaoPayload({}).text, '월령 · 돈사주');
  check('공유 시트 text는 끝 공백 제거', S.kakaoPayload({ text: 'a  ' }).text, 'a');
  check('url 없으면 클립보드 = 본문', S.kakaoPayload({ text: 'a', url: '' }).clipboard, 'a');

  /* 팩폭·궁합 문구도 그대로 페이로드로 쓸 수 있다 */
  var kp3 = S.kakaoPayload({ text: S.soloQuote({ ilju: '기축일주', keyword: '계약서를 의심하라' }), url: url });
  ok('팩폭 카톡 본문 링크 없음', kp3.text.indexOf('http') < 0);
  ok('팩폭 카톡 클립보드 링크 있음', kp3.clipboard.indexOf(url) >= 0);
  var kp4 = S.kakaoPayload({ text: S.gunghapSummary({ score: 78, band: '재물 상승 동맹' }), url: url });
  ok('궁합 카톡 본문 점수', kp4.text.indexOf('78점') >= 0);

  /* ---- 11. 공유 시트 지원 판별 ---- */
  ok('navigator.share 있으면 지원', S.canNativeShare({ share: function () {} }));
  ok('navigator.share 없으면 미지원', !S.canNativeShare({}));
  ok('navigator 없으면 미지원', !S.canNativeShare(null));
  ok('share가 함수 아니면 미지원', !S.canNativeShare({ share: 'yes' }));
  ok('클립보드 안내 문구', S.kakaoCopyMessage().indexOf('붙여넣으면 카드가 자동으로 뜹니다') >= 0);

  /* ---- 12. 모바일 판별(공유 시트 vs 복사) ---- */
  ok('아이폰 UA는 모바일', S.isMobileBrowser({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' }));
  ok('안드로이드 UA는 모바일', S.isMobileBrowser({ userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-S918N) Mobile' }));
  ok('아이패드 터치 기기는 모바일', S.isMobileBrowser({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 5 }));
  ok('윈도우 데스크탑은 모바일 아님', !S.isMobileBrowser({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120', maxTouchPoints: 0 }));
  ok('빈 navigator는 모바일 아님', !S.isMobileBrowser({}));
  ok('navigator 없으면 모바일 아님', !S.isMobileBrowser(null));

  out.push(fail === 0 ? 'ALL PASS' : ('FAILED: ' + fail));

  var text = out.join('\n');
  if (typeof globalThis !== 'undefined') {
    globalThis.__shareText = text;
    globalThis.__shareFail = fail;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { fail: fail, text: text };
})();
