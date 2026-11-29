/* ============================================================
 * 월령 · 음력 ↔ 양력 변환 (lunar.js) — 자동 생성 파일
 *   scripts/build_lunar.py 가 만든다. 직접 고치지 말 것.
 *   데이터: 한국천문연구원(KARI) 음력 데이터 (korean_lunar_calendar)
 *   범위: 1920~2040년 · 윤달 포함
 * ============================================================ */
(function (root) {
  'use strict';

  var YEAR_MIN = 1920;
  var YEAR_MAX = 2040;
  var ANCHOR = '1920-02-20';   /* 음력 1920-01-01 의 양력 날짜 */
  var DATA = [
  0xc2c4049b,0x82c40a4b,0x83005b4b,0x82c406a9,0xc2c40ad4,0x83024bb5,0x82c402b6,0x82c6095b,
  0xc3002537,0x82c40497,0x82fe6656,0x82c40e4a,0xc2c60ea5,0x830156a9,0x82c605b5,0x82c402b6,
  0xc30138ae,0x82c4092e,0x83017c8d,0x82c40c95,0xc2c40d4a,0x83016d8a,0x82c60b69,0x82c6056d,
  0xc301425b,0x82c4025d,0x82c4092d,0x83002d2b,0xc2c40a95,0x83007d55,0x82c40b4a,0x82c60b55,
  0xc3015555,0x82c604db,0x82c4025b,0x83013857,0xc2c4052b,0x83008a9b,0x82c40695,0x82c406aa,
  0xc3006aea,0x82c60ab5,0x82c404b6,0x83004aae,0xc2c60a57,0x82c40527,0x82fe3726,0x82c60d95,
  0xc30076b5,0x82c4056a,0x82c609ad,0x830054dd,0xc2c404ae,0x82c40a4e,0x83004d4d,0x82c40d25,
  0xc3008d59,0x82c40b54,0x82c60d6a,0x8301695a,0xc2c6095b,0x82c4049b,0x83004a9b,0x82c40a4b,
  0xc300ab27,0x82c406a5,0x82c406d4,0x83026b75,0xc2c402b6,0x82c6095b,0x830054b7,0x82c40497,
  0xc2c4064b,0x82fe374a,0x82c60ea5,0x830086d9,0xc2c605ad,0x82c402b6,0x8300596e,0x82c4092e,
  0xc2c40c96,0x83004e95,0x82c40d4a,0x82c60da5,0xc3002755,0x82c4056c,0x83027abb,0x82c4025d,
  0xc2c4092d,0x83005cab,0x82c40a95,0x82c40b4a,0xc3013b4a,0x82c60b55,0x8300955d,0x82c404ba,
  0xc2c60a5b,0x83005557,0x82c4052b,0x82c40a95,0xc3004b95,0x82c406aa,0x82c60ad5,0x830026b5,
  0xc2c404b6,0x83006a6e,0x82c60a57,0x82c40527,0xc2fe56a6,0x82c60d93,0x82c405aa,0x83003b6a,
  0xc2c6096d,0x8300b4af,0x82c404ae,0x82c40a4d,0xc3016d0d,0x82c40d25,0x82c40d52,0x83005dd4,
  0xc2c60b6a,
  ];

  function isInt(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v; }
  function inRange(y) { return isInt(y) && y >= YEAR_MIN && y <= YEAR_MAX; }
  function dataOf(y) { return DATA[y - YEAR_MIN]; }

  /* 윤달 번호 — 0이면 그 해에 윤달이 없다 */
  function leapMonth(y) { return inRange(y) ? (dataOf(y) >> 12) & 0x000F : 0; }

  /* 그 해 음력 전체 일수 */
  function yearDays(y) { return inRange(y) ? (dataOf(y) >> 17) & 0x01FF : 0; }

  /* m월(윤달이면 leap=true)의 일수 — 29 또는 30 */
  function monthDays(y, m, leap) {
    if (!inRange(y) || !isInt(m) || m < 1 || m > 12) return 0;
    var d = dataOf(y);
    if (leap) return leapMonth(y) === m ? (((d >> 16) & 1) ? 30 : 29) : 0;
    return ((d >> (12 - m)) & 1) ? 30 : 29;
  }

  function anchorUtc() {
    var p = ANCHOR.split('-').map(Number);
    return Date.UTC(p[0], p[1] - 1, p[2]);
  }

  /* 그 해 음력 1월 1일의 양력 Date(UTC) */
  function newYearUtc(y) {
    var t = anchorUtc();
    for (var i = YEAR_MIN; i < y; i++) t += yearDays(i) * 86400000;
    return t;
  }

  /* 음력 연도의 달 목록 — [{m, leap, days}, …] (윤달은 해당 월 뒤에 붙는다) */
  function monthsOf(y) {
    if (!inRange(y)) return [];
    var out = [], l = leapMonth(y);
    for (var m = 1; m <= 12; m++) {
      out.push({ m: m, leap: false, days: monthDays(y, m, false) });
      if (l === m) out.push({ m: m, leap: true, days: monthDays(y, m, true) });
    }
    return out;
  }

  /* 음력 → 양력. 실패하면 null */
  function lunarToSolar(y, m, d, leap) {
    if (!inRange(y) || !isInt(m) || !isInt(d) || m < 1 || m > 12 || d < 1) return null;
    leap = !!leap;
    if (leap && leapMonth(y) !== m) return null;
    var days = monthDays(y, m, leap);
    if (!days || d > days) return null;
    var t = newYearUtc(y);
    var list = monthsOf(y);
    for (var i = 0; i < list.length; i++) {
      var mo = list[i];
      if (mo.m === m && mo.leap === leap) { t += (d - 1) * 86400000; break; }
      t += mo.days * 86400000;
    }
    var dt = new Date(t);
    return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
  }

  /* 양력 → 음력. 실패(범위 밖)하면 null */
  function solarToLunar(y, m, d) {
    if (!inRange(y) || !isInt(m) || !isInt(d) || m < 1 || m > 12 || d < 1 || d > 31) return null;
    var t = Date.UTC(y, m - 1, d);
    var a = anchorUtc();
    if (t < a) return null;
    var ly = YEAR_MIN;
    while (ly <= YEAR_MAX && newYearUtc(ly + 1) <= t) ly++;
    if (ly > YEAR_MAX) return null;
    var rest = Math.round((t - newYearUtc(ly)) / 86400000);
    var list = monthsOf(ly);
    for (var i = 0; i < list.length; i++) {
      if (rest < list[i].days) {
        return { year: ly, month: list[i].m, day: rest + 1, leap: list[i].leap };
      }
      rest -= list[i].days;
    }
    return null;
  }

  function formatLunar(o) {
    if (!o) return '';
    return o.year + '년 ' + (o.leap ? '윤' : '') + o.month + '월 ' + o.day + '일';
  }

  function formatSolar(o) {
    if (!o) return '';
    return o.year + '년 ' + o.month + '월 ' + o.day + '일';
  }

  var API = {
    YEAR_MIN: YEAR_MIN,
    YEAR_MAX: YEAR_MAX,
    leapMonth: leapMonth,
    monthDays: monthDays,
    monthsOf: monthsOf,
    yearDays: yearDays,
    lunarToSolar: lunarToSolar,
    solarToLunar: solarToLunar,
    formatLunar: formatLunar,
    formatSolar: formatSolar
  };

  root.WolryeongLunar = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
