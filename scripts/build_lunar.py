#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""월령 · 음력→양력 변환 데이터(assets/js/lunar.js) 생성기

사이트는 생년월일을 항상 **양력**으로 계산한다. 입력 퍼널에서 '음력'을 고른
사람이 음력 생일을 그대로 넣을 수 있도록, 1920~2040년 한국 음력 데이터를
JS 모듈로 굽는다.

데이터 출처: 한국천문연구원(KARI) 음력 데이터를 옮긴
`korean_lunar_calendar` (KOREAN_LUNAR_DATA) — 각 해의 32비트 값에
  bit 12~15 : 윤달 번호(0이면 윤달 없음)
  bit 16    : 윤달이 큰달(30일)인지
  bit (12-m): m월이 큰달(30일)인지 (m=1 → bit 11 … m=12 → bit 0)
  bit 17~25 : 그 해 음력 전체 일수
가 들어 있다.

사용법
------
    python3 scripts/build_lunar.py            # 생성 + KLC 대조 검증
    python3 scripts/build_lunar.py --check    # 파일이 데이터와 일치하는지만 확인
"""

import sys
from pathlib import Path

try:
    from korean_lunar_calendar import KoreanLunarCalendar as KLC
except ImportError:  # pragma: no cover
    sys.exit("korean_lunar_calendar 모듈이 필요합니다: pip install korean_lunar_calendar")

try:
    import quickjs
except ImportError:  # pragma: no cover
    sys.exit("quickjs 모듈이 필요합니다: pip install quickjs")

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "js" / "lunar.js"

YEAR_MIN = 1920
YEAR_MAX = 2040


def data_of(year):
    return KLC.KOREAN_LUNAR_DATA[year - KLC.KOREAN_LUNAR_BASE_YEAR]


def leap_month(year):
    return (data_of(year) >> 12) & 0x000F


def anchor_solar():
    """음력 1920-01-01의 양력 날짜 — JS가 계산을 시작하는 기준점."""
    c = KLC()
    c.setLunarDate(YEAR_MIN, 1, 1, False)
    return "%04d-%02d-%02d" % (c.solarYear, c.solarMonth, c.solarDay)


def render_js():
    hexes = []
    for y in range(YEAR_MIN, YEAR_MAX + 1):
        hexes.append("%08x" % data_of(y))
    lines = []
    for i in range(0, len(hexes), 8):
        lines.append("  " + ",".join("0x" + h for h in hexes[i:i + 8]) + ",")
    data_block = "\n".join(lines)
    return f"""/* ============================================================
 * 월령 · 음력 ↔ 양력 변환 (lunar.js) — 자동 생성 파일
 *   scripts/build_lunar.py 가 만든다. 직접 고치지 말 것.
 *   데이터: 한국천문연구원(KARI) 음력 데이터 (korean_lunar_calendar)
 *   범위: {YEAR_MIN}~{YEAR_MAX}년 · 윤달 포함
 * ============================================================ */
(function (root) {{
  'use strict';

  var YEAR_MIN = {YEAR_MIN};
  var YEAR_MAX = {YEAR_MAX};
  var ANCHOR = '{anchor_solar()}';   /* 음력 {YEAR_MIN}-01-01 의 양력 날짜 */
  var DATA = [
{data_block}
  ];

  function isInt(v) {{ return typeof v === 'number' && isFinite(v) && Math.floor(v) === v; }}
  function inRange(y) {{ return isInt(y) && y >= YEAR_MIN && y <= YEAR_MAX; }}
  function dataOf(y) {{ return DATA[y - YEAR_MIN]; }}

  /* 윤달 번호 — 0이면 그 해에 윤달이 없다 */
  function leapMonth(y) {{ return inRange(y) ? (dataOf(y) >> 12) & 0x000F : 0; }}

  /* 그 해 음력 전체 일수 */
  function yearDays(y) {{ return inRange(y) ? (dataOf(y) >> 17) & 0x01FF : 0; }}

  /* m월(윤달이면 leap=true)의 일수 — 29 또는 30 */
  function monthDays(y, m, leap) {{
    if (!inRange(y) || !isInt(m) || m < 1 || m > 12) return 0;
    var d = dataOf(y);
    if (leap) return leapMonth(y) === m ? (((d >> 16) & 1) ? 30 : 29) : 0;
    return ((d >> (12 - m)) & 1) ? 30 : 29;
  }}

  function anchorUtc() {{
    var p = ANCHOR.split('-').map(Number);
    return Date.UTC(p[0], p[1] - 1, p[2]);
  }}

  /* 그 해 음력 1월 1일의 양력 Date(UTC) */
  function newYearUtc(y) {{
    var t = anchorUtc();
    for (var i = YEAR_MIN; i < y; i++) t += yearDays(i) * 86400000;
    return t;
  }}

  /* 음력 연도의 달 목록 — [{{m, leap, days}}, …] (윤달은 해당 월 뒤에 붙는다) */
  function monthsOf(y) {{
    if (!inRange(y)) return [];
    var out = [], l = leapMonth(y);
    for (var m = 1; m <= 12; m++) {{
      out.push({{ m: m, leap: false, days: monthDays(y, m, false) }});
      if (l === m) out.push({{ m: m, leap: true, days: monthDays(y, m, true) }});
    }}
    return out;
  }}

  /* 음력 → 양력. 실패하면 null */
  function lunarToSolar(y, m, d, leap) {{
    if (!inRange(y) || !isInt(m) || !isInt(d) || m < 1 || m > 12 || d < 1) return null;
    leap = !!leap;
    if (leap && leapMonth(y) !== m) return null;
    var days = monthDays(y, m, leap);
    if (!days || d > days) return null;
    var t = newYearUtc(y);
    var list = monthsOf(y);
    for (var i = 0; i < list.length; i++) {{
      var mo = list[i];
      if (mo.m === m && mo.leap === leap) {{ t += (d - 1) * 86400000; break; }}
      t += mo.days * 86400000;
    }}
    var dt = new Date(t);
    return {{ year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() }};
  }}

  /* 양력 → 음력. 실패(범위 밖)하면 null */
  function solarToLunar(y, m, d) {{
    if (!inRange(y) || !isInt(m) || !isInt(d) || m < 1 || m > 12 || d < 1 || d > 31) return null;
    var t = Date.UTC(y, m - 1, d);
    var a = anchorUtc();
    if (t < a) return null;
    var ly = YEAR_MIN;
    while (ly <= YEAR_MAX && newYearUtc(ly + 1) <= t) ly++;
    if (ly > YEAR_MAX) return null;
    var rest = Math.round((t - newYearUtc(ly)) / 86400000);
    var list = monthsOf(ly);
    for (var i = 0; i < list.length; i++) {{
      if (rest < list[i].days) {{
        return {{ year: ly, month: list[i].m, day: rest + 1, leap: list[i].leap }};
      }}
      rest -= list[i].days;
    }}
    return null;
  }}

  function formatLunar(o) {{
    if (!o) return '';
    return o.year + '년 ' + (o.leap ? '윤' : '') + o.month + '월 ' + o.day + '일';
  }}

  function formatSolar(o) {{
    if (!o) return '';
    return o.year + '년 ' + o.month + '월 ' + o.day + '일';
  }}

  var API = {{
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
  }};

  root.WolryeongLunar = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
}})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
"""


def verify(js_text):
    """생성한 JS를 quickjs로 돌려 KLC 결과와 대조한다."""
    ctx = quickjs.Context()
    ctx.eval(js_text + "\n;var L = WolryeongLunar;")
    samples = []
    # 매년 1·2·6·11월 초하루, 윤달 초하루, 그리고 무작위 날짜
    for y in range(YEAR_MIN, YEAR_MAX + 1):
        for m in (1, 2, 6, 11):
            samples.append((y, m, 1, False))
            samples.append((y, m, 15, False))
        l = leap_month(y)
        if l:
            samples.append((y, l, 1, True))
            samples.append((y, l, 10, True))
    step = 0
    for y in range(YEAR_MIN, YEAR_MAX + 1, 7):
        for m in range(1, 13):
            days = KLC()
            d = (y * 7 + m * 13) % 27 + 1
            samples.append((y, m, d, False))
            step += 1

    bad = []
    for (y, m, d, leap) in samples:
        c = KLC()
        c.setLunarDate(y, m, d, leap)
        exp = "%04d-%02d-%02d" % (c.solarYear, c.solarMonth, c.solarDay)
        got = ctx.eval("JSON.stringify(L.lunarToSolar(%d,%d,%d,%s))" % (y, m, d, "true" if leap else "false"))
        if got in ("null", "undefined"):
            bad.append((y, m, d, leap, exp, got))
            continue
        import json as _json
        g = _json.loads(got)
        got_s = "%04d-%02d-%02d" % (g["year"], g["month"], g["day"])
        if got_s != exp:
            bad.append((y, m, d, leap, exp, got_s))
            continue
        # 왕복: 양력 → 음력
        back = ctx.eval("JSON.stringify(L.solarToLunar(%d,%d,%d))" % (g["year"], g["month"], g["day"]))
        b = _json.loads(back)
        if (b["year"], b["month"], b["day"], bool(b["leap"])) != (y, m, d, leap):
            bad.append(("roundtrip", y, m, d, leap, back))

    return len(samples), bad


def main():
    js_text = render_js()
    n, bad = verify(js_text)
    print("대조 표본 %d건 · 불일치 %d건" % (n, len(bad)))
    if bad:
        for b in bad[:10]:
            print(" -", b)
        sys.exit(1)

    if "--check" in sys.argv[1:]:
        if not OUT.exists() or OUT.read_text(encoding="utf-8") != js_text:
            print("lunar.js가 최신 데이터와 다릅니다. python3 scripts/build_lunar.py 로 재생성하세요.")
            sys.exit(1)
        print("lunar.js 최신 상태")
        return

    OUT.write_text(js_text, encoding="utf-8")
    print("생성 완료:", OUT.relative_to(ROOT), "(%d bytes)" % len(js_text.encode("utf-8")))


if __name__ == "__main__":
    main()
