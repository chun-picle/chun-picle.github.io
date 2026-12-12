/* ============================================================
 * 월령 · 2027 재물운 365일 캘린더 (calendar365.js) — 일본판
 *
 *  - 브라우저 안에서 2027-01-01 ~ 2027-12-31(365일)의 일진(천간·지지)을 계산
 *  - 사용자 일간·신강/신약·용신과의 관계로 일별 재물운 점수와 짧은 해석을 산출
 *  - 표준 RFC 5545 .ics(구글 캘린더·아이폰 캘린더) 본문을 만든다
 *
 * 서버·외부 API를 쓰지 않는다. DOM을 만지지 않는 순수 계산 모듈이다.
 * 표시 문구는 일본어, 내부 키·비교용 한국어 식별자는 그대로 둔다.
 * ============================================================ */
(function (root) {
  'use strict';

  var S = root.SajuCore;

  /* 일본어 표시 헬퍼 — ja.js가 아직 안 실렸어도 죽지 않게 폴백 */
  function id(v) { return v; }
  var JA = root.WolryeongJA || {
    el: id, tenGod: id, stem: id, branch: id, pillar: id,
    strength: id, kanji: id, t: id
  };

  var YEAR = 2027;
  var DOW_NAME = ['日', '月', '火', '水', '木', '金', '土'];
  var MONTH_NAME = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

  /* 등급 — 화면·인쇄·.ics가 같은 말을 쓴다 */
  var GRADE_LABEL = { good: '金運の良い日', mid: 'ふつうの日', care: '慎重にしたい日' };
  var GOOD_MIN = 1.4;    /* 이 점수 이상이면 '좋은 흐름' (한 해 약 30%) */
  var CARE_MAX = -0.7;   /* 이 점수 이하이면 '신중' (한 해 약 30%) */

  /* 일별 짧은 해석 — 등급 × 그날 천간의 십성(나에게 들어오는 기운).
     안쪽 키(재성·식상…)는 코어 십성 그룹 식별자라 한국어로 유지한다 */
  var PHRASE = {
    good: {
      재성: ['契約・入金・単価交渉がうまく進む日です。先送りしていた請求書を送るのに向いています。',
        'お金がなめらかに回る日です。支払い・精算・売上確認を今日のうちに終えておいてください。'],
      식상: ['営業・提案・紹介が効く日です。連絡と発表をこの日に寄せてください。',
        '自分の話を切り出すのに良い日です。見積書・紹介文を送ってみてください。'],
      관성: ['会議・報告・書類提出がなめらかな日です。名前のかかる場に出るのに向いています。',
        '公式な手続きがすらすら進む日です。申請・受付・面談を入れてください。'],
      인성: ['勉強・書類・権利整理に力がつく日です。契約書の確認と登記チェックに向いています。',
        '文書を読んで整理するのに良い日です。約款と条件を今日確認してください。'],
      비겁: ['自分で進めていた仕事を直接終えるのに良い日です。一人で決めても揺らぎません。',
        '自分のペースで押し切るのに良い日です。先送りしていた決断を一つ、今日処理してください。']
    },
    mid: {
      재성: ['無難な日です。支払い・入金は確認だけにして、大きな決断は先送りしてください。',
        '平凡な日です。支出は少なく、確認は念入りに。'],
      식상: ['無難な日です。アイデアは集めて、発表は次の良い日へ回してください。',
        '平凡な日です。準備と整理に使うと良い日です。'],
      관성: ['無難な日です。書類は下書きまで、署名は次へ。',
        '平凡な日です。約束は入れても、契約書への署名は先送りしてください。'],
      인성: ['無難な日です。文書・権利は読んでおくだけにしてください。',
        '平凡な日です。勉強と整理にエネルギーを使ってください。'],
      비겁: ['無難な日です。人との会いは軽く、お金の話は短く。',
        '平凡な日です。自分の仕事を一つ終えるだけで十分です。']
    },
    care: {
      재성: ['お金が漏れやすい日です。衝動買いと大きな支出を先送りしてください。',
        '支出が漏れる日です。カートに入れるだけにして、今日は決済しないでください。'],
      식상: ['言葉が先走りやすい日です。メッセージ・メールはもう一度読んでから送ってください。',
        '表現が強くなる日です。目上の人への言葉は下書きのまま残しておいてください。'],
      관성: ['圧力と締切が重なる日です。支払日・提出日を前倒ししておいてください。',
        '書類・手続きで引っかかる日です。署名と受付は一日先送りしてください。'],
      인성: ['考えが増えて決断が遅れる日です。検討だけして、結論は明日へ。',
        '文書で詰まりやすい日です。約款は明日もう一度読んでください。'],
      비겁: ['人と取り分が絡みやすい日です。共同経営・共同支出の話は今日切り出さないでください。',
        '競争と支出が重なる日です。比べて買うことは先送りしてください。']
    }
  };

  /* 키는 코어 관계 식별자(충·형·파·해)라 한국어로 유지한다 */
  var REL_CLASH = {
    충: '日支とぶつかる日なので、引っ越し・名義・大きな決済は一日先送りしてください。',
    형: '書類と精算で摩擦が生まれやすいので、確認手順をもう一つ入れてください。',
    파: '約束が崩れやすい日です。時間と場所をもう一度確認してください。',
    해: '言い間違いと誤解が生まれやすい日です。通話は短く終えてください。'
  };

  var KIND_OF_SS = {
    편재: '재성', 정재: '재성', 식신: '식상', 상관: '식상',
    편관: '관성', 정관: '관성', 편인: '인성', 정인: '인성',
    비견: '비겁', 겁재: '비겁'
  };

  /* ---------- 날짜 도우미 ---------- */

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function dayIndexOf(y, m, d) {
    return ((S.jdn(y, m, d) + 49) % 60 + 60) % 60;
  }

  function dowOf(y, m, d) {
    /* 0=일 … 6=토 (Date 없이 계산) */
    return (S.jdn(y, m, d) + 1) % 7;
  }

  function dateKey(y, m, d) { return y + '-' + pad(m) + '-' + pad(d); }
  function compact(y, m, d) { return '' + y + pad(m) + pad(d); }

  /* ---------- 점수 ---------- */

  function strengthAdj(el, st) {
    var kind = S.kindOf(st.dmEl, el);
    if (st.label === '신약') return (kind === 'bi' || kind === 'in') ? 1.0 : -0.85;
    if (st.label === '신강') return (kind === 'bi' || kind === 'in') ? -0.7 : 0.45;
    return 0.05;
  }

  function favOf(el, ys) {
    if (!ys) return 'mid';
    if (el === ys.yongEl) return 'yong';
    if (el === ys.huiEl) return 'hui';
    if (el === ys.giEl) return 'gi';
    return 'mid';
  }

  /* 하루치 계산 — core·strength·yongsin만 있으면 어느 날짜든 같은 규칙 */
  function dayInfo(core, st, ys, y, m, d) {
    var idx = dayIndexOf(y, m, d);
    var gan = idx % 10, ji = idx % 12;
    var ss = S.sipsung(core.dayGan, gan);
    var ssJi = S.sipsungJi(core.dayGan, ji);
    var rel = S.relation(core.dayJi, ji);
    var elGan = S.GAN[gan].el, elJi = S.JI[ji].el;

    var BASE = root.Report.BASE_SCORE, REL_ADJ = root.Report.REL_ADJ;
    var score = (BASE[ss] || 0) * 0.55 + (BASE[ssJi] || 0) * 0.35;
    rel.forEach(function (r) { score += (REL_ADJ[r] || 0) * 0.9; });
    score += strengthAdj(elGan, st) * 0.9 + strengthAdj(elJi, st) * 0.7;

    var favGan = favOf(elGan, ys), favJi = favOf(elJi, ys);
    if (favGan === 'yong' || favJi === 'yong') score += 0.9;
    else if (favGan === 'hui' || favJi === 'hui') score += 0.45;
    else if (favGan === 'gi' || favJi === 'gi') score -= 0.9;

    if (core.counts[elGan] === 0) score += 0.25;
    else if (core.counts[elGan] >= 3) score -= 0.25;

    score = Math.round(score * 10) / 10;

    var grade = score >= GOOD_MIN ? 'good' : score <= CARE_MAX ? 'care' : 'mid';
    var kind = KIND_OF_SS[ss] || '비겁';
    var bank = PHRASE[grade][kind] || PHRASE[grade]['비겁'];
    var note = bank[(d + gan) % bank.length];

    /* 부딪히는 날은 이유를 한 줄 덧붙인다 — 같은 '신중'이라도 이유가 다르다 */
    if (grade !== 'good' && rel.length) {
      for (var i = 0; i < rel.length; i++) {
        if (REL_CLASH[rel[i]]) { note += REL_CLASH[rel[i]]; break; }
      }
    } else if (grade === 'good' && rel.indexOf('합') >= 0) {
      note += '取引がまとまりやすい配置です。';
    } else if (grade === 'good' && favGan === 'yong' && favJi === 'yong') {
      note += '一番の味方になる気が一日を包んだ日です。';
    }

    /* label·short·dowName·gradeLabel·note는 표시용이라 일본어로 낸다.
       ganH·jiH·ss·ssJi·kind·rel은 코어 식별자라 한국어 그대로 둔다
       (표시 쪽에서 JA.stem/JA.tenGod/JA.relation으로 변환할 것) */
    var label = JA.pillar(S.GAN[gan].h + S.JI[ji].h);
    return {
      date: dateKey(y, m, d),
      y: y, m: m, d: d,
      dow: dowOf(y, m, d),
      dowName: DOW_NAME[dowOf(y, m, d)],
      idx: idx,
      ganH: S.GAN[gan].h, ganHan: S.GAN[gan].han,
      jiH: S.JI[ji].h, jiHan: S.JI[ji].han,
      label: label,
      hanja: S.GAN[gan].han + S.JI[ji].han,
      ss: ss, ssJi: ssJi,
      kind: kind,
      rel: rel,
      favGan: favGan, favJi: favJi,
      score: score,
      grade: grade,
      gradeLabel: GRADE_LABEL[grade],
      note: note,
      short: label + 'の日 ・ ' + GRADE_LABEL[grade]
    };
  }

  function daysInMonth(y, m) {
    if (m === 2) return (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 29 : 28;
    return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  }

  /* ---------- 한 해 전체 ---------- */
  function build(core, rep, opt) {
    opt = opt || {};
    var year = opt.year || YEAR;
    var st = rep.strength || S.strength(core);
    var ys = rep.yongsin;
    var days = [];
    var months = [];

    for (var m = 1; m <= 12; m++) {
      var list = [];
      var n = daysInMonth(year, m);
      for (var d = 1; d <= n; d++) {
        var info = dayInfo(core, st, ys, year, m, d);
        days.push(info);
        list.push(info);
      }
      var goods = list.filter(function (x) { return x.grade === 'good'; });
      var cares = list.filter(function (x) { return x.grade === 'care'; });
      months.push({
        no: m,
        name: MONTH_NAME[m - 1],
        days: list,
        good: goods.length,
        care: cares.length,
        mid: list.length - goods.length - cares.length,
        best: goods.slice().sort(function (a, b) { return b.score - a.score; })[0] || null,
        worst: cares.slice().sort(function (a, b) { return a.score - b.score; })[0] || null,
        bestDays: goods.slice().sort(function (a, b) { return b.score - a.score; }).slice(0, 3),
        careDays: cares.slice().sort(function (a, b) { return a.score - b.score; }).slice(0, 2)
      });
    }

    var allGood = days.filter(function (x) { return x.grade === 'good'; });
    var allCare = days.filter(function (x) { return x.grade === 'care'; });

    return {
      year: year,
      days: days,
      months: months,
      summary: {
        total: days.length,
        good: allGood.length,
        mid: days.length - allGood.length - allCare.length,
        care: allCare.length,
        goodPct: Math.round(allGood.length / days.length * 100),
        carePct: Math.round(allCare.length / days.length * 100),
        topGood: allGood.slice().sort(function (a, b) { return b.score - a.score; }).slice(0, 6),
        topCare: allCare.slice().sort(function (a, b) { return a.score - b.score; }).slice(0, 6)
      }
    };
  }

  /* ---------- .ics (RFC 5545) ---------- */

  function utf8Bytes(ch) {
    var c = ch.charCodeAt(0);
    if (c < 0x80) return 1;
    if (c < 0x800) return 2;
    if (c >= 0xD800 && c <= 0xDBFF) return 4;
    return 3;
  }

  /* 논리 줄을 75옥텟 이하로 접는다(계속 줄은 앞에 공백 하나). 멀티바이트 문자는 쪼개지 않는다. */
  function fold(line) {
    if (!line) return '';
    var pieces = [];
    var cur = '';
    var curBytes = 0;
    for (var i = 0; i < line.length; i++) {
      var code = line.charCodeAt(i);
      var chunk = line.charAt(i);
      var bytes;
      if (code >= 0xD800 && code <= 0xDBFF) { chunk += line.charAt(++i); bytes = 4; }
      else bytes = utf8Bytes(chunk);
      var limit = 75 - (pieces.length ? 1 : 0);
      if (curBytes + bytes > limit) {
        pieces.push(cur);
        cur = chunk;
        curBytes = bytes;
      } else {
        cur += chunk;
        curBytes += bytes;
      }
    }
    pieces.push(cur);
    return pieces.join('\r\n ');
  }

  /* TEXT 값 이스케이프: 역슬래시 → 세미콜론 → 콤마 → 줄바꿈 */
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r\n|\r|\n/g, '\\n');
  }

  function dtStamp(now) {
    var t = now || new Date();
    return '' + t.getUTCFullYear() + pad(t.getUTCMonth() + 1) + pad(t.getUTCDate()) +
      'T' + pad(t.getUTCHours()) + pad(t.getUTCMinutes()) + pad(t.getUTCSeconds()) + 'Z';
  }

  function nextDay(y, m, d) {
    var dm = daysInMonth(y, m);
    if (d < dm) return compact(y, m, d + 1);
    if (m < 12) return compact(y, m + 1, 1);
    return compact(y + 1, 1, 1);
  }

  /* .ics 본문 — 주요 길일·신중일 + 월별 요약 이벤트.
     구조 키워드·UID·파일명 규칙은 유지하고 라벨만 일본어로 바꾼다 */
  function ics(core, rep, opt) {
    opt = opt || {};
    var cal = opt.cal || build(core, rep, opt);
    var stamp = dtStamp(opt.now);
    var lines = [];
    var L = function (s) { lines.push(s); };

    L('BEGIN:VCALENDAR');
    L('VERSION:2.0');
    L('PRODID:-//Wolryeong//2027 Money Calendar//JA');
    L('CALSCALE:GREGORIAN');
    L('METHOD:PUBLISH');
    L('X-WR-CALNAME:' + esc('月霊四柱 ・ 2027年 金運カレンダー'));
    L('X-WR-TIMEZONE:Asia/Tokyo');
    L('X-WR-CALDESC:' + esc('四柱推命の日干・用神で計算した2027年365日の金運。' +
      '金運の良い日 ' + cal.summary.good + '日・ふつうの日 ' + cal.summary.mid + '日・慎重にしたい日 ' + cal.summary.care + '日。'));

    var events = 0;
    cal.months.forEach(function (mo) {
      /* 1일 — 그 달 요약(한 달에 한 칸) */
      var first = mo.days[0];
      L('BEGIN:VEVENT');
      L('UID:wolryeong-2027-' + compact(cal.year, mo.no, 1) + '-summary@wolryeong-saju');
      L('DTSTAMP:' + stamp);
      L('DTSTART;VALUE=DATE:' + compact(cal.year, mo.no, 1));
      L('DTEND;VALUE=DATE:' + nextDay(cal.year, mo.no, 1));
      L('SUMMARY:' + esc('月霊四柱 ・ ' + mo.no + '月の金運まとめ（金運の良い日 ' + mo.good + '日）'));
      L('DESCRIPTION:' + esc(
        mo.no + '月は金運の良い日 ' + mo.good + '日、ふつうの日 ' + mo.mid + '日、慎重にしたい日 ' + mo.care + '日です。' +
        (mo.best ? '一番良い日は' + mo.best.m + '月' + mo.best.d + '日（' + mo.best.label + 'の日）— ' + mo.best.note : '') +
        (mo.worst ? '一番気をつけたい日は' + mo.worst.m + '月' + mo.worst.d + '日（' + mo.worst.label + 'の日）— ' + mo.worst.note : '')
      ));
      L('CATEGORIES:' + esc('月霊四柱 金運,月のまとめ'));
      L('TRANSP:TRANSPARENT');
      L('END:VEVENT');
      events++;

      /* 그 달의 주요 길일 · 신중일 */
      mo.bestDays.forEach(function (day) {
        L('BEGIN:VEVENT');
        L('UID:wolryeong-2027-' + compact(day.y, day.m, day.d) + '-good@wolryeong-saju');
        L('DTSTAMP:' + stamp);
        L('DTSTART;VALUE=DATE:' + compact(day.y, day.m, day.d));
        L('DTEND;VALUE=DATE:' + nextDay(day.y, day.m, day.d));
        L('SUMMARY:' + esc('月霊四柱 ・ 金運の良い日 ' + day.label + 'の日 — ' + JA.tenGod(day.ss)));
        L('DESCRIPTION:' + esc(day.m + '月' + day.d + '日（' + day.dowName + '）' + day.hanja + 'の日 ・ ' +
          JA.tenGod(day.ss) + '・' + JA.tenGod(day.ssJi) + ' ・ 金運スコア ' + day.score + '点。' + day.note));
        L('CATEGORIES:' + esc('月霊四柱 金運,金運の良い日'));
        L('TRANSP:TRANSPARENT');
        L('END:VEVENT');
        events++;
      });

      mo.careDays.forEach(function (day) {
        L('BEGIN:VEVENT');
        L('UID:wolryeong-2027-' + compact(day.y, day.m, day.d) + '-care@wolryeong-saju');
        L('DTSTAMP:' + stamp);
        L('DTSTART;VALUE=DATE:' + compact(day.y, day.m, day.d));
        L('DTEND;VALUE=DATE:' + nextDay(day.y, day.m, day.d));
        L('SUMMARY:' + esc('月霊四柱 ・ 慎重にしたい日 ' + day.label + 'の日 — 大きな支払いは先送りに'));
        L('DESCRIPTION:' + esc(day.m + '月' + day.d + '日（' + day.dowName + '）' + day.hanja + 'の日 ・ ' +
          JA.tenGod(day.ss) + '・' + JA.tenGod(day.ssJi) + ' ・ 金運スコア ' + day.score + '点。' + day.note));
        L('CATEGORIES:' + esc('月霊四柱 金運,慎重にしたい日'));
        L('TRANSP:TRANSPARENT');
        L('END:VEVENT');
        events++;
      });
    });

    L('END:VCALENDAR');
    return { text: lines.map(fold).join('\r\n') + '\r\n', events: events };
  }

  function fileName(year) { return 'wolryeong-' + (year || YEAR) + '-money-calendar.ics'; }

  root.Calendar365 = {
    YEAR: YEAR,
    GRADE_LABEL: GRADE_LABEL,
    GOOD_MIN: GOOD_MIN,
    CARE_MAX: CARE_MAX,
    DOW_NAME: DOW_NAME,
    build: build,
    dayInfo: dayInfo,
    dayIndexOf: dayIndexOf,
    dowOf: dowOf,
    daysInMonth: daysInMonth,
    ics: ics,
    fold: fold,
    fileName: fileName
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Calendar365;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
