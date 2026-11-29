/* ============================================================
 * 월령 v4 검증 테스트 (tests/test_v4.js)
 * 실행: python3 tests/run_tests.py
 *
 *  - 음력 ↔ 양력 변환: 한국천문연구원 데이터(korean_lunar_calendar)와 대조한 값
 *      · 윤달 있는 해/없는 해, 29일/30일 달, 범위 밖·없는 날짜
 *  - 티저 문구: 사용자의 실제 연도·일주·부족한 오행이 들어가고 시간 미상 문구가 갈린다
 *  - 티저 미리보기: 엔진으로 사주를 계산해 일주·부족한 오행을 뽑는다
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
  function has(label, text, needle) {
    var cond = String(text == null ? '' : text).indexOf(needle) >= 0;
    if (!cond) fail++;
    out.push((cond ? 'PASS' : 'FAIL') + ' | ' + label + (cond ? '' : ' | "' + needle + '" 없음 → ' + text));
  }

  var L = (typeof WolryeongLunar !== 'undefined') ? WolryeongLunar : null;
  var F = (typeof WolryeongFunnel !== 'undefined') ? WolryeongFunnel : null;

  /* ---- 1. 음력 → 양력 (KARI 데이터 대조값) ---- */
  ok('lunar.js 로드', !!L);

  function ymd(o) { return o ? (o.year + '-' + o.month + '-' + o.day) : 'null'; }

  check('음력 1990-03-25', ymd(L.lunarToSolar(1990, 3, 25, false)), '1990-4-20');
  check('음력 2024-01-01 (설날)', ymd(L.lunarToSolar(2024, 1, 1, false)), '2024-2-10');
  check('음력 1995-08-15 (추석)', ymd(L.lunarToSolar(1995, 8, 15, false)), '1995-9-9');
  check('음력 2023 윤2월 1일', ymd(L.lunarToSolar(2023, 2, 1, true)), '2023-3-22');
  check('음력 2023 2월 1일', ymd(L.lunarToSolar(2023, 2, 1, false)), '2023-2-20');
  check('음력 2020 윤4월 1일', ymd(L.lunarToSolar(2020, 4, 1, true)), '2020-5-23');

  /* ---- 2. 양력 → 음력 ---- */
  var lu = L.solarToLunar(1990, 4, 20);
  check('양력 1990-04-20 → 음력 월', lu && lu.month, 3);
  check('양력 1990-04-20 → 음력 일', lu && lu.day, 25);
  check('윤달 아님', lu && lu.leap, false);
  var lu2 = L.solarToLunar(2023, 3, 22);
  check('양력 2023-03-22 → 윤2월', lu2 && (lu2.month + ':' + lu2.leap), '2:true');

  /* ---- 3. 윤달 목록 ---- */
  check('1995년 윤달 = 8월', L.leapMonth(1995), 8);
  check('2023년 윤달 = 2월', L.leapMonth(2023), 2);
  check('2024년 윤달 없음', L.leapMonth(2024), 0);
  check('2033년 윤달 = 11월', L.leapMonth(2033), 11);

  var m1995 = L.monthsOf(1995);
  check('1995년 달 수(윤달 포함 13)', m1995.length, 13);
  check('1995년 윤8월 위치', m1995[8].m + ':' + m1995[8].leap, '8:true');
  check('달 길이는 29 또는 30', m1995.every(function (x) { return x.days === 29 || x.days === 30; }), true);

  /* ---- 4. 없는 날짜·범위 밖은 null ---- */
  check('윤달 없는 해에 윤달 요청', L.lunarToSolar(2024, 2, 1, true), null);
  check('29일 달의 30일', L.lunarToSolar(2024, 1, 30, false), null);
  check('범위 밖 연도(1919)', L.lunarToSolar(1919, 1, 1, false), null);
  check('범위 밖 연도(2041)', L.lunarToSolar(2041, 1, 1, false), null);
  check('월 13', L.lunarToSolar(1995, 13, 1, false), null);
  check('일 0', L.lunarToSolar(1995, 1, 0, false), null);
  check('양력 범위 밖', L.solarToLunar(1910, 1, 1), null);

  /* ---- 5. 왕복 일치 (1920~2040 표본) ---- */
  var roundBad = 0;
  for (var y = L.YEAR_MIN; y <= L.YEAR_MAX; y += 13) {
    for (var m = 1; m <= 12; m += 5) {
      var s = L.lunarToSolar(y, m, 1, false);
      var back = s ? L.solarToLunar(s.year, s.month, s.day) : null;
      if (!back || back.year !== y || back.month !== m || back.day !== 1) roundBad++;
    }
  }
  check('왕복 불일치 0건', roundBad, 0);

  /* ---- 6. 티저 문구 ---- */
  ok('funnel.js 로드', !!F);
  var t = F.teaserLines({ year: 1995, ilju: '기축일주', least: '수', leastHan: '水', leastCount: 1, timeUnknown: false });
  check('티저 줄 수', t.length, 3);
  check('티저 1줄 — 연도·일주', t[0], '1995년생… 기축일주군.');
  has('티저 2줄 — 부족한 오행 개수', t[1], '수(水) 기운이 1개뿐이야');
  has('티저 2줄 — 도발 문구', t[1], '돈이 어째서 거기서 새는지');
  check('티저 3줄 — 시간 알 때', t[2], '각오됐으면 잠깐만 기다려.');

  var t2 = F.teaserLines({ year: 2001, ilju: '정미일주', timeUnknown: true });
  check('시간 미상 3줄', t2[2], '시각은 모른다니까, 그만큼만 봐줄게.');
  ok('오행 정보 없으면 괄호 없음', t2[1].indexOf('(') < 0);
  has('오행 정보 없어도 도발은 유지', t2[1], '딱 하나 보이는데');
  ok('undefined 문자열 없음', t.join(' ').indexOf('undefined') < 0 && t2.join(' ').indexOf('undefined') < 0);

  /* ---- 7. 티저 미리보기 — 엔진 계산 ---- */
  var pv = F.preview({ year: 1990, month: 3, day: 25, hour: 15, minute: 30, timeUnknown: false }, 'f');
  check('미리보기 연도', pv && pv.year, 1990);
  check('미리보기 일주', pv && pv.ilju, '기축일주');
  ok('부족한 오행이 다섯 중 하나', pv && ['목', '화', '토', '금', '수'].indexOf(pv.least) >= 0);
  ok('부족한 오행 개수는 0 이상', pv && pv.leastCount >= 0);

  var pv2 = F.preview({ year: 1995, month: 8, day: 21, timeUnknown: true }, 'f');
  ok('시간 미상도 미리보기 계산', !!pv2 && pv2.timeUnknown === true);
  ok('잘못된 입력은 null', F.preview({ year: 1800, month: 1, day: 1 }, 'f') === null);

  /* ---- 8. 미리보기 → 티저 문구 연결 ---- */
  var lines = F.teaserLines(pv);
  has('실제 일주가 티저에 들어감', lines[0], pv.ilju);
  has('실제 연도가 티저에 들어감', lines[0], '1990년생');

  out.push(fail === 0 ? 'ALL PASS' : ('FAILED: ' + fail));

  var text = out.join('\n');
  if (typeof globalThis !== 'undefined') {
    globalThis.__v4Text = text;
    globalThis.__v4Fail = fail;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { fail: fail, text: text };
})();
