/* ============================================================
 * 월령 · 리포트 생성기 (report.js)
 * 사주 원국 + 해석 콘텐츠 → 화면용 리포트 객체
 *
 *  - 신강/신약 판정(득령·득지·득세)과 용신·희신·기신
 *  - 10년 대운 계산과 현재 대운 × 2027 세운
 *  - 2027 4대 재물 영역(현금흐름·사업·계약·부동산)
 *  - 돈 새는 구멍 & 현실 보완 전략
 *  - 12개월 심화(천간 십성 × 지지 십성 × 일지 관계 × 신강/신약)
 *  - 분기별 로드맵
 * ============================================================ */
(function (root) {
  'use strict';

  var C = root.CONTENT;
  var S = root.SajuCore;

  /* 日本語表示ヘルパー (ja.js が先に読み込まれる)。無い環境でも落ちないようフォールバックを入れる。 */
  var JA = root.WolryeongJA || {};
  ['el', 'elYomi', 'tenGod', 'stem', 'branch', 'pillar', 'animal', 'unsung',
   'strength', 'gyeok', 'pos', 'sinsal', 'relation', 'monthName', 'kanji', 't']
    .forEach(function (k) {
      if (typeof JA[k] !== 'function') JA[k] = function (v) { return v; };
    });
  /* 合・沖などの関係配列を表示用に変換する */
  function relJoin(arr) {
    return (arr || []).map(function (x) { return JA.relation(x); }).join('・');
  }
  /* JA.relation が拾わない 半方 などの安全網 */
  function relName(name, type) {
    return String(JA.relation(name, type))
      .replace(/반/g, '半');
  }
  function elJoin(arr) {
    return (arr || []).map(function (e) { return JA.el(e); }).join('・');
  }
  /* コンテンツ文の先頭 n 文 (日本語の 。 区切りにも対応) */
  function sentHead(text, n) {
    return String(text || '').split(/。|\.\s+/).filter(Boolean)
      .slice(0, n || 1).join('。') + '。';
  }

  var DIR_NAME = ['北', '北北東', '東北東', '東', '東南東', '南南東',
    '南', '南南西', '西南西', '西', '西北西', '北北西'];

  var CHEONEUL = [[1, 7], [0, 8], [11, 9], [11, 9], [1, 7], [0, 8], [1, 7], [2, 6], [3, 5], [3, 5]];

  /* 도화(桃花) — 삼합국 기준: 인오술→묘, 신자진→유, 사유축→오, 해묘미→자 */
  var DOHWA = [9, 6, 3, 0, 9, 6, 3, 0, 9, 6, 3, 0];

  var BASE_SCORE = {
    비견: 0.2, 겁재: -1.0, 식신: 1.5, 상관: 0.0,
    편재: 2.2, 정재: 2.0, 편관: -1.4, 정관: 1.2,
    편인: -0.4, 정인: 1.0
  };
  var REL_ADJ = { 합: 1.0, 충: -1.4, 형: -0.9, 파: -0.5, 해: -0.6 };

  var ELS = ['목', '화', '토', '금', '수'];

  /* 십성 이름 옆에 붙이는 짧은 풀이 — 처음 나오는 자리에서 한 번씩 */
  var SS_SHORT = {
    비견: '独立・競争の気', 겁재: '出費や取り分の変数になる気',
    식신: 'アイテム・現金創出の気', 상관: '営業・表現の気',
    편재: '流動現金・大きなお金の気', 정재: '固定収入・精算の気',
    편관: 'プレッシャー・リスクの気', 정관: '法人・契約・制度の気',
    편인: '文書・権利の気', 정인: '不動産・後押しの気'
  };
  function ssShort(name) {
    return JA.tenGod(name) + (SS_SHORT[name] ? '（' + SS_SHORT[name] + '）' : '');
  }

  function strengthKey(st) {
    return st.label === '신강' ? 'strong' : st.label === '신약' ? 'weak' : 'mid';
  }
  function strengthSS(st, ss) {
    var bank = C.STRENGTH_SS && C.STRENGTH_SS[ss];
    return bank ? (bank[strengthKey(st)] || '') : '';
  }

  function firstSentence(s) {
    var i = s.indexOf('. ');
    return i > 0 ? s.slice(0, i + 1) : s;
  }

  function gradeOf(score) {
    if (score >= 3.0) return 5;
    if (score >= 1.7) return 4;
    if (score >= 0.5) return 3;
    if (score >= -0.8) return 2;
    return 1;
  }

  function relText(a, b) {
    return S.relation(a, b);
  }

  function fmtPct(n) { return Math.round(n) + '%'; }

  /* 받침에 맞춰 조사를 붙인다: josa('수','가','이') → '수가' */
  function josa(word, withB, withoutB) {
    var ch = String(word).charAt(String(word).length - 1);
    var c = ch.charCodeAt(0);
    if (c < 0xAC00 || c > 0xD7A3) return word + withoutB;
    return word + ((c - 0xAC00) % 28 !== 0 ? withB : withoutB);
  }

  /* ---------- 원국 십성 집계 ---------- */
  function sipsungMap(core) {
    var p = core.pillarName;
    var map = { 비견: 0, 겁재: 0, 식신: 0, 상관: 0, 편재: 0, 정재: 0, 편관: 0, 정관: 0, 편인: 0, 정인: 0 };
    var positions = [
      { key: 'year', name: '년' }, { key: 'month', name: '월' }, { key: 'day', name: '일' }
    ];
    if (p.hour) positions.push({ key: 'hour', name: '시' });

    var rows = [];
    positions.forEach(function (pos) {
      var pl = p[pos.key];
      if (pl.sipsungGan !== '일간') map[pl.sipsungGan] += 1;
      map[pl.sipsungJi] += 1;
      rows.push({ pos: pos.name, gan: pl.ganH, ji: pl.jiH, ganSS: pl.sipsungGan, jiSS: pl.sipsungJi });
    });
    return { map: map, rows: rows };
  }

  /* ---------- 신강/신약 + 용신 ---------- */

  function favorOf(el, ys) {
    if (!ys) return 'mid';
    if (el === ys.yongEl) return 'yong';
    if (el === ys.huiEl) return 'hui';
    if (el === ys.giEl) return 'gi';
    return 'mid';
  }

  function buildYongsin(core, st) {
    var el = st.el, g = st.groups;
    var yongEl, huiEl, giEl, reason;

    var kindGloss = {
      bi: '味方であり、自分の主観・推進の気',
      in: '学び・思考・助けを受ける気',
      sik: 'アイデア・表現・実行の気',
      jae: 'お金と結果を作る気',
      gwan: '職場・責任・社会的な基準の気'
    };
    var kindLabel = {
      bi: JA.tenGod('비겁'), in: JA.tenGod('인성'), sik: JA.tenGod('식상'),
      jae: JA.tenGod('재성'), gwan: JA.tenGod('관성')
    };
    function g5(kind, elName) {
      return JA.el(elName) + '（' + kindLabel[kind] + '・' + kindGloss[kind] + '）';
    }

    if (st.label === '신강') {
      if (g.gwan > 0) {
        yongEl = el.gwan; huiEl = el.jae;
        reason = '自分の力が余り気味（身強）で、責任の気である' + g5('gwan', yongEl) + 'が' + g.gwan + 'つあり、余る力を受け止める器がすでにあります。その力を仕事・役職・評判へ注ぐのがいちばん自然で、内側だけに使うと頑固さと消耗に変わってしまいます。';
      } else if (g.jae > 0) {
        yongEl = el.jae; huiEl = el.sik;
        reason = '自分の力が余り気味（身強）なのに、責任の気は薄めです。この場合は、お金と結果の気である' + g5('jae', yongEl) + 'へ力を外に使うほうが合っています。自分で直接扱うお金だからこそ、管理が鍵になります。';
      } else {
        yongEl = el.sik; huiEl = el.bi;
        reason = '力は余っているのに、お金と責任の気はどちらも薄めです。この場合は、アイデア・表現の気である' + g5('sik', yongEl) + 'で才能を外へ開くのが処方です。作って表現すること自体が、力を抜く装置になります。';
      }
      giEl = el.in;
    } else if (st.label === '신약') {
      if (g.in > 0) {
        yongEl = el.in; huiEl = el.bi;
        reason = '自分の力は薄め（身弱）ですが、学びの気である' + g5('in', yongEl) + 'が' + g.in + 'つあります。勉強・資格・人の助けで根を満たすことが先で、お金を追う前に自分の値段と土台を上げてこそ力が残ります。';
      } else {
        yongEl = el.bi; huiEl = el.in;
        reason = '自分の力も学びの気も薄めなので、味方の気である' + g5('bi', yongEl) + 'の力で立つ必要があります。同僚・家族・協力者をそばに置き、一人で全部背負うと才能より体力が先に底をつきます。';
      }
      giEl = g.jae > 0 ? el.jae : el.gwan;
    } else {
      var minEl = ELS[0], maxEl = ELS[0];
      ELS.forEach(function (e) {
        if (core.counts[e] < core.counts[minEl]) minEl = e;
        if (core.counts[e] > core.counts[maxEl]) maxEl = e;
      });
      yongEl = minEl;
      huiEl = S.inElement(minEl);
      giEl = maxEl === minEl ? el.gwan : maxEl;
      reason = '自分を助ける力と消耗する力が近く、バランスの取れたタイプ（中和）です。この場合はいちばん薄い' + JA.elYomi(minEl) + 'の気を満たす方向で人・場所・仕事を選ぶと、流れが生きてきます。';
    }

    var rx = C.ELEMENT_RX[yongEl];
    var giRx = C.ELEMENT_RX[giEl];

    return {
      yongEl: yongEl, huiEl: huiEl, giEl: giEl,
      yongHan: S.ELEMENT_HAN[yongEl], huiHan: S.ELEMENT_HAN[huiEl], giHan: S.ELEMENT_HAN[giEl],
      reason: reason,
      rx: rx,
      giRx: giRx,
      yongRole: C.YONG_ROLE.yong,
      huiRole: C.YONG_ROLE.hui,
      giRole: C.YONG_ROLE.gi
    };
  }

  /* ---------- 대운 ---------- */

  function daeunTone(d, ys) {
    var s = 0;
    [d.elGan, d.elJi].forEach(function (e) {
      var f = favorOf(e, ys);
      if (f === 'yong') s += 1;
      else if (f === 'hui') s += 0.5;
      else if (f === 'gi') s -= 1;
    });
    if (s >= 1) return { key: 'good', label: '吉', score: s };
    if (s <= -0.8) return { key: 'bad', label: '注意', score: s };
    return { key: 'mid', label: '中立', score: s };
  }

  function buildDaeun(core, st, ys, now) {
    var gender = (core.input && core.input.gender) || 'f';
    var dn = S.daeun(core, { gender: gender });
    var age = S.ageOn(core.input, now);

    dn.list.forEach(function (d) {
      var t = daeunTone(d, ys);
      d.tone = t.key;
      d.toneLabel = t.label;
      d.ganTheme = C.DAEUN_SS[d.ganSS] ? C.DAEUN_SS[d.ganSS].gan : '';
      d.jiTheme = C.DAEUN_SS[d.jiSS] ? C.DAEUN_SS[d.jiSS].ji : '';
    });

    var cur = S.currentDaeun(dn, age);
    var idx = cur ? cur.index : (age < dn.startAge ? 0 : dn.list.length - 1);
    var item = dn.list[idx];
    var upcoming = age < dn.startAge;

    var curRel = S.relation(item.ji, core.dayJi);
    var body = 'この10年は' + JA.kanji(item.han || JA.pillar(item.label)) + 'の気で、表の気（天干）は' + ssShort(item.ganSS) +
      '、土台の気（地支）は' + ssShort(item.jiSS) + 'の区間です。' + item.ganTheme + '。' + item.jiTheme;
    if (curRel.length) {
      body += ' この10年の土台の文字' + JA.branch(item.jiH) + 'が、自分の場所（日支）' + JA.branch(core.dayPillar.jiH) + 'と' + relJoin(curRel) +
        'で結ばれるため、暮らしの形（住む場所・働く場所・関係）が実際に変わる出来事がこの中で起こります。';
    } else {
      body += ' この10年の土台の文字は自分の場所と直接ぶつからないため、外の環境より自分の選択で盤面が分かれる区間です。';
    }
    body += item.tone === 'good'
      ? ' 自分に力になる気（用神・喜神）が乗った10年なので、押し切った仕事が残ります。'
      : item.tone === 'bad'
        ? ' 減らすべき気（忌神）が乗った10年なので、拡大より守る運営が必要です。'
        : ' 特に力にもならず引っかかりもしない、準備した分だけ出る淡々とした区間です。';

    /* 2027 정미년 × 현재 대운 */
    var yGan = 3, yJi = 7;
    var ySS = S.sipsung(core.dayGan, yGan);
    var yJiSS = S.sipsungJi(core.dayGan, yJi);
    var relDY = S.relation(item.ji, yJi);
    var relDYD = S.relation(item.ji, core.dayJi);
    var yFavGan = favorOf(S.GAN[yGan].el, ys);
    var yFavJi = favorOf(S.JI[yJi].el, ys);

    var favPhrase;
    if ((yFavGan === 'yong' || yFavGan === 'hui') && (yFavJi === 'yong' || yFavJi === 'hui')) {
      favPhrase = '表の気も土台の気も自分に力になる側（用神・喜神）なので、この10年の中でいちばん力が乗る年です';
    } else if ((yFavGan === 'gi' || yFavGan === 'mid') && (yFavJi === 'gi' || yFavJi === 'mid') && (yFavGan === 'gi' || yFavJi === 'gi')) {
      favPhrase = '表の気と土台の気に減らすべき気（忌神）が敷かれているため、年が進むほど重くなります。出費と約束を減らす側が勝ちます';
    } else {
      favPhrase = '表の気と土台の気の有利・不利が交錯し、上半期と下半期の体感が違います';
    }

    var with2027 = '2027年 丁未は、' + JA.pillar(item.label) + 'の大運の中で、表の気が' + ssShort(ySS) + '・土台の気が' + ssShort(yJiSS) +
      'の年です。' + favPhrase + '。 ';
    if (relDY.length) {
      with2027 += 'この10年の土台の文字' + JA.branch(item.jiH) + 'と2027年の文字' + JA.kanji(S.JI[yJi].han) + 'が' + relJoin(relDY) +
        'で結ばれるため、この10年の大きな方向が2027年に一度大きく揺れ、具体的な出来事として現れます。 ';
    } else {
      with2027 += '10年の土台の文字と2027年の文字は直接ぶつからないため、10年の流れの上に2027年の色が重なる年です。 ';
    }
    if (relDYD.length) {
      with2027 += 'ここに2027年の文字' + JA.kanji(S.JI[yJi].han) + 'が自分の場所（日支）と' + relJoin(relDYD) +
        'で結ばれるため、関係・住まい・所属の変化が実際に生じる年と読みます。';
    } else {
      with2027 += '2027年の文字は自分の場所と直接ぶつからないため、関係の大きな枠は維持されるほうです。';
    }

    var whoYear = S.GAN[core.yearPillar.gan].yang ? '陽年' : '陰年';
    var who = whoYear + (gender === 'm' ? '・男性' : '・女性');
    var dirText = (dn.forward ? '順行' : '逆行');
    var dirReason = who + 'のため、' + (dn.forward ? '次の節入り日' : '前の節入り日') +
      'までの日数を「3日＝1年」で割り、10年の運が始まる年齢（大運数）を決めます。';

    return {
      forward: dn.forward,
      directionText: dirText,
      directionReason: dirReason,
      whoText: who,
      dayGap: dn.dayGap,
      yearsExact: dn.yearsExact,
      startAge: dn.startAge,
      gender: gender,
      age: age,
      currentIndex: idx,
      current: item,
      upcoming: upcoming,
      list: dn.list,
      head: JA.pillar(item.label) + 'の大運 — ' + item.ganTheme,
      body: body,
      with2027: with2027
    };
  }

  /* ---------- 12개월 ---------- */

  function strengthAdj(el, st) {
    var kind = S.kindOf(st.dmEl, el);
    if (st.label === '신약') return (kind === 'bi' || kind === 'in') ? 1.0 : -0.85;
    if (st.label === '신강') return (kind === 'bi' || kind === 'in') ? -0.7 : 0.45;
    return 0.05;
  }

  function buildMonthly(core, st, ys) {
    var dJi = core.dayJi;
    var out = [];
    var usedTitles = {};
    var rxCount = {};
    var REL_ORDER = ['충', '형', '해', '파', '합'];

    function push(mon, range) {
      var ss = S.sipsung(core.dayGan, mon.gan);
      var ssJi = S.sipsungJi(core.dayGan, mon.ji);
      var rel = S.relation(mon.ji, dJi);
      var elGan = S.GAN[mon.gan].el;
      var elJi = S.JI[mon.ji].el;

      var score = (BASE_SCORE[ss] || 0) * 0.62;
      score += (BASE_SCORE[ssJi] || 0) * 0.38;
      rel.forEach(function (r) { score += (REL_ADJ[r] || 0); });
      score += strengthAdj(elGan, st) + strengthAdj(elJi, st) * 0.85;

      /* 용신·희신·기신이 걸린 달은 세기를 한 번 더 조정 */
      var favGan = favorOf(elGan, ys), favJi = favorOf(elJi, ys);
      var fav = 'mid';
      if (favGan === 'yong' || favJi === 'yong') fav = 'yong';
      else if (favGan === 'hui' || favJi === 'hui') fav = 'hui';
      else if (favGan === 'gi' && favJi === 'gi') fav = 'gi';
      else if (favGan === 'gi' || favJi === 'gi') fav = 'gi';
      score += fav === 'yong' ? 1.1 : fav === 'hui' ? 0.6 : fav === 'gi' ? -1.2 : 0;

      if (core.counts[elGan] === 0) score += 0.3;
      else if (core.counts[elGan] >= 3) score -= 0.3;

      score = Math.round(score * 10) / 10;

      var relSentence = C.MONTH_REL_NONE[out.length % C.MONTH_REL_NONE.length];
      for (var i = 0; i < REL_ORDER.length; i++) {
        if (rel.indexOf(REL_ORDER[i]) >= 0) { relSentence = C.MONTH_REL[REL_ORDER[i]]; break; }
      }
      var favEl = (favGan === fav) ? elGan : elJi;
      if (fav === 'yong') favEl = favGan === 'yong' ? elGan : elJi;
      if (fav === 'hui') favEl = favGan === 'hui' ? elGan : elJi;
      if (fav === 'gi') favEl = favGan === 'gi' ? elGan : elJi;
      var favBank = C.MONTH_FAV[fav === 'mid' ? 'mid' : fav];
      var favSentence = favBank[out.length % favBank.length].replace('{el}', JA.el(favEl));

      var monthNo = out.length + 1;
      var rxKind = gradeOf(score) >= 4 ? 'attack' : gradeOf(score) <= 2 ? 'defend' : 'mid';
      var toneTag = rxKind === 'attack' ? '押す月' : rxKind === 'defend' ? '守る月' : '整える月';
      var title = C.MONTH_HEAD[ss] + ' — ' + C.MONTH_TAIL[ssJi] + '（' + toneTag + '）';
      if (usedTitles[title]) title = title + '（' + monthNo + '月）';
      usedTitles[title] = true;

      var actMoney = C.MONTH_ACT.money[ss];
      if (fav === 'gi') actMoney += ' この月は忌神がかかっているので、新しい決済・新しい投資は作らないでください。';

      var scene = (C.MONTH_SCENE || [])[monthNo - 1] || '';
      var startDay = String(range || '').split('~')[0];
      var rxBank = (C.MONTH_RX || {})[rxKind] || [];
      rxCount[rxKind] = (rxCount[rxKind] || 0) + 1;
      var rx = rxBank.length
        ? rxBank[(rxCount[rxKind] - 1) % rxBank.length].replace('{start}', startDay)
        : '';
      /* 年単位の STRENGTH_SS 文は年間総運にだけ置く。月には、その月の調子に合わせた一言だけ。 */
      var stMonth = rxKind === 'attack' ? 'push' : rxKind === 'defend' ? 'hold' : 'tidy';
      var mHead = monthNo + '月は';
      var strengthSentence = st.label === '신강'
        ? (stMonth === 'push' ? mHead + '力が余る命式の勢いをそのまま押せます。'
          : stMonth === 'hold' ? mHead + '力が余る命式ほど、抑えて守るほうが残ります。'
            : mHead + '力が余る命式なので、勢いを一つに絞ると残ります。')
        : st.label === '신약'
          ? (stMonth === 'push' ? mHead + '力の薄い命式なので、押す場面を一つに絞ってください。'
            : stMonth === 'hold' ? mHead + '力の薄い命式なので、体力を回復に回してください。'
              : mHead + '力の薄い命式なので、一つを終えるつもりで組んでください。')
          : (stMonth === 'push' ? mHead + '力のバランスが取れているので、押すならここです。'
            : stMonth === 'hold' ? mHead + '力が取れていても守りを優先してください。'
              : mHead + '力のバランスが取れているので、無理も無策も要りません。');
      if (rx) actMoney += ' ' + rx;

      var actRelation = C.MONTH_ACT.rel[ssJi];
      if (rel.length) actRelation += ' ' + (C.RELATION_NOTE[rel[0]] || '');

      out.push({
        no: out.length + 1,
        name: mon.name,
        label: mon.label,
        ganSS: ss,
        jiSS: ssJi,
        rel: rel,
        relNote: relSentence,
        fav: fav,
        favEl: favEl,
        grade: gradeOf(score),
        score: score,
        range: range,
        title: title,
        body: [C.MONTH_GAN[ss], C.MONTH_JI[ssJi], relSentence, favSentence,
          strengthSentence, scene].filter(Boolean).join(' '),
        actMoney: actMoney,
        actRelation: actRelation
      });
    }

    var y2026 = S.yearlyMonths(2026);
    var y2027 = S.yearlyMonths(2027);
    var r2026 = S.monthRanges(2026);
    var r2027 = S.monthRanges(2027);

    function rangeStr(t) {
      var a = t.start, b = t.end;
      function fmt(s) { return (+s.substr(0, 2)) + '/' + (+s.substr(2, 2)); }
      return fmt(a) + '~' + fmt(b);
    }

    /* 1월은 2026 사주년의 축월(辛丑) */
    push(y2026[11], rangeStr(r2026[11]));
    /* 2월 인월 ~ 12월 자월 */
    for (var i = 0; i < 11; i++) push(y2027[i], rangeStr(r2027[i]));
    return out;
  }

  /* ---------- 분기 ---------- */

  function buildQuarters(months) {
    var arr = [1, 2, 3, 4].map(function (q) {
      var ms = months.filter(function (m) { return Math.ceil(m.no / 3) === q; });
      var sum = ms.reduce(function (a, m) { return a + m.score; }, 0);
      var avg = Math.round(sum / ms.length * 10) / 10;
      var sorted = ms.slice().sort(function (a, b) { return b.score - a.score; });
      var counts = {};
      ms.forEach(function (m) { counts[m.ganSS] = (counts[m.ganSS] || 0) + 1; });
      var dominant = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })[0];
      return {
        key: 'Q' + q,
        months: ms,
        avg: avg,
        best: sorted[0],
        worst: sorted[sorted.length - 1],
        dominant: dominant,
        label: ''
      };
    });

    var ranked = arr.slice().sort(function (a, b) { return b.avg - a.avg; });
    ranked[0].label = '공격';
    ranked[ranked.length - 1].label = '방어';
    var mids = ranked.slice(1, ranked.length - 1);
    mids.sort(function (a, b) { return b.avg - a.avg; });
    if (mids.length >= 2) { mids[0].label = '수확'; mids[1].label = '정비'; }
    else if (mids.length === 1) mids[0].label = '정비';

    arr.forEach(function (q) {
      var t = C.QUARTER_TEXT[q.label];
      q.head = t.head;
      var relWord = q.label === '공격' ? '四つの四半期の中で流れがいちばんよい区間です。'
        : q.label === '방어' ? '四つの四半期の中でいちばん押される区間です。'
          : '';
      q.body = relWord + t.body + ' この四半期の中心の気は' + ssShort(q.dominant) + 'で、いちばん力が乗る月は' +
        q.best.no + '月（' + JA.pillar(q.best.label) + '）、いちばん押される月は' + q.worst.no + '月（' + JA.pillar(q.worst.label) + '）です。';
      q.action = C.MONTH_ACT.money[q.dominant];
    });
    return arr;
  }

  /* ---------- 4대 재물 영역 (현금흐름·사업·계약·부동산) ---------- */

  /* 계약서에 반드시 넣어야 하는 안전장치 — 계약 유형별 */
  var DOC_SAFE = {
    gwan: '標準契約書・承認手続き・解約条項を先に置き、口約束はその場で文字に残してください。',
    in: '登記事項証明書・権利関係・保証条項を契約前に直接読み、不動産なら重要事項説明を受けてから検討期限を決め、その日に結論を出してください。',
    jae: '手付金・中間金・残金と遅延利息、検収基準を数字で固定し、実印と印鑑証明書が必要な契約は署名・押印前に揃えてください。',
    bi: '持分・議決権・役割・出口（売却）条件を契約の1ページ目に書いてください。',
    sik: '成果物単位の代金、検収基準、請求日を契約書に入れてください。'
  };

  function monthNames(arr, max) {
    return arr.slice(0, max || 3).map(function (m) { return m.no + '月（' + JA.pillar(m.label) + '）'; }).join('・');
  }

  /* 권역별 지역 콕 찝기([{ zone, picks }]) → 한 줄 텍스트. 화면은 zones 배열로 권역마다 줄을 나눠 그린다. */
  function areaText(area) {
    if (!area) return '';
    if (typeof area === 'string') return area;
    return area.map(function (z) { return z.zone + ' — ' + z.picks; }).join(' / ');
  }

  /* ---------- 나에게 맞는 부동산 방위·입지 (오행 풍수) ----------
     용신 기운이 들어오는 방향·자리를 쉽게 풀고, 넘치는 기신 쪽 집은 피하도록 한 줄 붙인다. */
  function buildFengshui(core, ys) {
    var FS = C.FENGSHUI;
    var fsEl = ys.yongEl, giEl = ys.giEl;
    var f = FS.el[fsEl], gf = FS.el[giEl];
    var n = core.counts[fsEl];

    var lead = 'この命式で満たすとよい気（用神）は' + JA.elYomi(fsEl) +
      (n === 0
        ? ' — 八文字の中に一つもなく、その場所が空いています。'
        : ' — ' + n + 'つで薄く置かれています。') +
      '家・オフィスもこの気が入ってくる側に構えてこそ、仕事が詰まりにくくお金も漏れにくくなります。' +
      FS.howto + ' いちばん下のエリア別の行（首都圏・関西・東海・九州・中国・四国・北海道・東北）で住んでいる地域を探すと、その方位を実際の町に置き換えた答えになります。' +
      '日本で家を選ぶ時は、方位に加えて日当たり（南向きかどうか）・駅近・風通し、そしてハザードマップ（洪水・地震リスク）と地盤もあわせて見てください。（いちばん少ない五行と用神は違う場合があります。）';

    var avoid = f.avoid;
    if (gf && giEl !== fsEl) {
      avoid += ' 反対に' + JA.el(giEl) + 'の気が余る家も負担になります — ' + gf.giAvoid + '。';
    }

    return {
      title: '自分に合う不動産の方位・立地（五行風水）',
      el: fsEl, giEl: giEl,
      lead: lead,
      rows: [
        { k: '基本原則', v: FS.basanimsu },
        { k: '方位', v: f.dir },
        { k: '立地・地形', v: f.place },
        { k: '避ける場所', v: avoid },
        { k: '地域ピンポイント', v: areaText(f.area), zones: f.area }
      ],
      note: '四柱推命・風水基準の立地相性です。実際の購入では登記・重要事項説明・ハザードマップ（洪水・地震リスク）・地盤・住宅ローンの返済計画をあわせて確認してください。'
    };
  }

  /* ---------- 돈복 확장 + 일반 운세 30% ----------
   * 양도사(돈복 70): 배우자·인연 돈복, 건강이 돈이다
   * 냥도사(일반 30): 연애·결혼운, 건강운, 직장·명예·인간관계운, 학업·자격·이동운
   * 전부 실제 계산값(배우자궁 십성·배우자성 개수와 자리·오행 과부족·세운 십성·신살·달)으로 갈린다. */
  function buildExtraSections(core, st, ys, months, ySS, yJiSS, defend) {
    var g = st.groups, counts = core.counts;
    var gender = (core.input && core.input.gender) === 'm' ? 'm' : 'f';
    var ssMap = sipsungMap(core).map;
    var sinsalNames = S.scanSinsal(core).map(function (s) { return s.name; });
    function hasSinsal(name) { return sinsalNames.indexOf(name) >= 0; }

    var spouseStars = gender === 'm' ? ['정재', '편재'] : ['정관', '편관'];
    var spouseKind = JA.tenGod(gender === 'm' ? '재성' : '관성');
    var spouseWho = gender === 'm' ? '妻' : '夫';
    var spouseCount = spouseStars.reduce(function (a, s) { return a + (ssMap[s] || 0); }, 0);
    var dayJiSS = core.pillarName.day.sipsungJi;
    var dayJiH = core.pillarName.day.jiH;
    var yRel = S.relation(core.dayJi, 7);
    var spouseMonths = months.filter(function (m) {
      return spouseStars.indexOf(m.ganSS) >= 0 || spouseStars.indexOf(m.jiSS) >= 0;
    });
    var spouseMonthText = spouseMonths.length ? monthNames(spouseMonths, 4) : 'はっきりした月なし';

    /* 배우자성이 앉은 자리 */
    var spouseSpots = [];
    [['year', '년주'], ['month', '월주'], ['day', '일주'], ['hour', '시주']].forEach(function (pair) {
      var pl = core.pillarName[pair[0]];
      if (!pl) return;
      if (spouseStars.indexOf(pl.sipsungGan) >= 0) spouseSpots.push(JA.pos(pair[1]) + 'の表の文字（' + JA.tenGod(pl.sipsungGan) + '）');
      if (spouseStars.indexOf(pl.sipsungJi) >= 0) spouseSpots.push(JA.pos(pair[1]) + 'の下の文字（' + JA.tenGod(pl.sipsungJi) + '）');
    });
    var dayHidden = S.janganSipsung(core.dayGan, core.dayJi);
    var hiddenSpouse = dayHidden.filter(function (h) { return spouseStars.indexOf(h.ss) >= 0; })[0];

    var jeongStar = spouseStars[0], pyeonStar = spouseStars[1];
    var starStateKey = spouseCount === 0 ? 'none'
      : spouseCount >= 3 ? 'many'
        : (ssMap[jeongStar] > 0 && ssMap[pyeonStar] > 0) ? 'both'
          : ssMap[jeongStar] > 0 ? 'jeong' : 'pyeon';
    var LD = C.LOVE_DETAIL || {};
    var starStateText = ((LD.starState || {})[starStateKey] || '').replace('{jeong}', JA.tenGod(jeongStar))
      .replace('{pyeon}', JA.tenGod(pyeonStar));
    var partnerTypeText = (LD.partnerType || {})[dayJiSS] || '';
    var cautionText = (LD.caution || {})[dayJiSS] || '';
    var meetingPlaceText = (LD.meetingPlace || {})[dayJiSS] || '';

    /* ---- ⑤ 배우자·인연 돈복 (양도사) ---- */
    var spouseHead = spouseCount === 0
      ? '配偶者の星（' + spouseKind + '）が表に出ていない構造 — ご縁は運が入る時にお金と一緒に来る'
      : '配偶者の宮 ' + JA.branch(dayJiH) + 'に' + JA.tenGod(dayJiSS) + ' ・ 配偶者の星' + spouseCount + 'つ — ご縁がお金の通り道になる場所';
    var spouseBody = '自分の場所（日支）' + JA.branch(dayJiH) + 'は配偶者が座る宮で、その気は' + JA.tenGod(dayJiSS) + 'です。' +
      C.SPOUSE_PALACE[dayJiSS] + ' ' +
      (spouseCount === 0
        ? '八文字に' + spouseWho + 'の気（' + spouseKind + '）が表に出ていないため、ご縁は普段より運が入る年と月に集まります。その時に出会った人とのお金の約束は、特に書面に残してください。'
        : spouseWho + 'の気（' + spouseKind + '）が' + spouseCount + 'つ、' + spouseSpots.join(' ・ ') + 'に座っています。' +
          (spouseSpots.some(function (s) { return s.indexOf(JA.pos('일주')) >= 0; })
            ? '配偶者の宮の中に直接入っているため、結婚・同居が暮らしと資産の形を実際に変えます。'
            : '配偶者の宮の外にあるため、ご縁は仕事と社会生活を通して入ってくるほうが自然です。')) +
      (hiddenSpouse
        ? ' 配偶者の宮の中にも' + JA.tenGod(hiddenSpouse.ss) + 'が隠れているため、表に見える関係より内側の実際の原動力がご縁を動かします。'
        : '') +
      ' 2027年 丁未は表の気が' + JA.tenGod(ySS) + '・土台の気が' + JA.tenGod(yJiSS) + 'の年で、' +
      (spouseStars.indexOf(ySS) >= 0 || spouseStars.indexOf(yJiSS) >= 0
        ? spouseWho + 'の気が直接入ってくる年です。ご縁の決断がそのままお金の決断になるので、結婚・同居・共同名義は条件を数字で確認してから決めてください。'
        : '配偶者の星は直接入ってきませんが、自分の場所と' + (yRel.length ? relJoin(yRel) + 'で絡み' : '直接ぶつからず') +
          '、関係の形が' + (yRel.indexOf('충') >= 0 ? '実際に変わりやすい年です。引っ越し・同居・別居のような決断は防御区間を避けて決めてください。' : '大きく揺れない年です。')) ;
    var spouse = {
      key: 'spouse', title: '配偶者・ご縁のお金運', mark: '縁', who: 'yang', group: 'money',
      head: spouseHead,
      body: spouseBody,
      line: 'お金運は一人で稼ぐだけじゃないんだよ。うまく出会えば、配偶者の場所がそのままお金の門になるよ。',
      bullets: [
        { k: '配偶者の宮', v: '日支 ' + JA.branch(dayJiH) + ' ・ ' + JA.tenGod(dayJiSS) + ' — ' + sentHead(C.SPOUSE_PALACE[dayJiSS], 1) },
        { k: 'ご縁がお金になる仕方', v: spouseCount === 0
          ? '運が入る年・月にご縁とお金が一緒に動きます。その時の共同出費・名義の決断は書面に残してください。'
          : spouseWho + 'の気が' + spouseSpots.join(' ・ ') + 'にあるため、その場所で出会ったご縁が資産につながりやすいです。' },
        { k: '2027年 ご縁・財運のタイミング', v: spouseMonths.length
          ? spouseMonthText + 'に' + spouseWho + 'の気が入ってきます。関係の大きな決断と共同のお金の約束は、この月に条件を確認して決めてください。'
          : '2027年は配偶者の星が入る月がはっきりしません。関係の大きな決断は攻撃区間に、共同出費は防御区間を避けて決めてください。' },
        { k: '一緒に守るルール', v: '共同口座と個人口座を分け、名義・住宅ローン・保証は関係が良い時ほど文書に残してください。お金運はそのルールの上で長持ちします。' }
      ]
    };
    if (starStateText) spouse.body += ' ' + starStateText;

    /* ---- ⑥ 건강이 돈이다 (양도사) ---- */
    var weakEls = ELS.filter(function (e) { return counts[e] === 0; });
    var strongEls = ELS.filter(function (e) { return counts[e] >= 3; });
    var weakestEl = weakEls[0] || ELS.slice().sort(function (a, b) { return counts[a] - counts[b]; })[0];
    var overEl = strongEls[0] || null;
    var defendText = defend.length ? monthNames(defend, 4) : '大きな防御月なし';
    var healthMoneyHead = weakEls.length
      ? elJoin(weakEls) + 'の気が空き、' + C.HEALTH_EL[weakestEl].organ.split(/[·・]/)[0] + '側が弱い構造 — 病気になるとお金が先に漏れる'
      : '五行が均等に混ざった構造 — 体を守ればお金は漏れない';
    var healthMoneyBody = 'お金運は稼ぐ力だけでなく、病気で失わない力まで含みます。' +
      (weakEls.length
        ? '八文字に' + elJoin(weakEls) + 'の気がなく、伝統的な解釈では' + C.HEALTH_EL[weakestEl].organ + '側が弱い場所と見ます。' + C.HEALTH_EL[weakestEl].weak + ' '
        : '五つの気が大きく欠けていないため、体の土台は無難なほうです。いちばん薄い' + JA.el(weakestEl) + 'の気（' + counts[weakestEl] + 'つ）側である' + C.HEALTH_EL[weakestEl].organ + 'を先にケアしてください。') +
      (overEl
        ? '反対に' + JA.el(overEl) + 'の気が' + counts[overEl] + 'つで余るため、' + C.HEALTH_EL[overEl].over + ' '
        : '') +
      'この構造でお金が漏れる形は、医療費そのものより、体が崩れて仕事を止める期間とその間の固定費です。' +
      '2027年の防御区間である' + defendText + 'には無理な日程と大きな決済をあわせて避け、健康診断と保険の点検をその前に済ませてください。' +
      'この解釈は伝統的な五行と体の対応による予防の観点であり、医学的な診断ではありません。症状があれば病院の受診が先です。';
    var healthMoney = {
      key: 'healthmoney', title: '健康がお金だ', mark: '健', who: 'yang', group: 'money',
      head: healthMoneyHead,
      body: healthMoneyBody,
      line: '体が崩れると福袋から漏れるものだよ。健康もお金運の一部だよ。',
      bullets: [
        { k: '弱い場所', v: JA.el(weakestEl) + 'の気（' + counts[weakestEl] + 'つ）— ' + C.HEALTH_EL[weakestEl].organ + '。' + C.HEALTH_EL[weakestEl].weak },
        { k: 'お金に漏れるパターン', v: '医療費より仕事を止める期間の固定費が大きいです。予備資金は最低3か月分の固定費だけ別に分けておいてください。' },
        { k: '防御する月', v: defend.length
          ? defendText + ' — 無理な日程・大きな決済を避け、検診と保険の点検はその前に済ませてください。'
          : '2027年に大きな防御月はありません。それでも四半期に一度は体と帳簿を一緒に点検してください。' },
        { k: '体の処方', v: C.HEALTH_EL[weakestEl].routine + '。' }
      ]
    };

    /* ---- ⑦ 연애·결혼운 2027 (냥도사) ---- */
    var dohwa = hasSinsal('도화살'), hongyeom = hasSinsal('홍염살');
    var loveMonths = months.filter(function (m) {
      return spouseStars.indexOf(m.ganSS) >= 0 || spouseStars.indexOf(m.jiSS) >= 0 || m.rel.indexOf('합') >= 0;
    });
    var loveHead = (dohwa && hongyeom) ? '桃華・紅艶の両方がある構造 — 縁が自然に集まる年'
      : dohwa ? '桃華がある構造 — 人を引きつける力が出る年'
        : hongyeom ? '紅艶がある構造 — 近づく人を選ぶ目が結果を分ける年'
          : spouseCount === 0 ? 'ご縁の気が表では薄い構造 — 2027年は待つより場所作りが先'
            : '2027年は関係の形がはっきり動く年 — 相手を見る目が結果を分けます';
    var charmKey = (dohwa && hongyeom) ? 'both' : dohwa ? 'dohwa' : hongyeom ? 'hongyeom' : 'none';
    var charmText = (LD.charm || {})[charmKey] || '';
    var loveBody = C.LIFE_TEXT.loveYear[ySS] + ' ' +
      (charmText ? charmText + ' ' : '') +
      '2027年の未の文字は自分の場所と' + (yRel.length ? relJoin(yRel) + 'で絡み、関係の形が実際に動きやすい年です。' : '直接ぶつからないため、関係の大きな枠は維持される年です。');
    var love = {
      key: 'love', title: '恋愛・結婚運 2027', mark: '愛', who: 'nyang', group: 'life',
      head: loveHead,
      body: loveBody,
      line: '恋愛運は見てあげる。でも大事なのはタイミングより相手を見る目。',
      bullets: [
        { k: '2027年 出会いのタイミング', v: loveMonths.length
          ? monthNames(loveMonths, 4) + 'にご縁の気が届きます。約束や集まりをこの月に集めておいてください。'
          : '2027年にご縁が集まる月ははっきりしません。仕事と趣味の場所を着実に守るほうが早いです。' },
        { k: '関係で守ること', v: yRel.indexOf('충') >= 0
          ? '自分の場所が沖を受ける年なので、関係の形が変わりやすいです。感情が高ぶった日の決断は先延ばしにしてください。'
          : '大きな決断は攻撃区間に、喧嘩が高ぶった日の約束は防御区間を避けて決めてください。' },
        { k: '合う相手のタイプ', v: partnerTypeText },
        { k: '出会いの場所', v: meetingPlaceText + (loveMonths.length
          ? ' 特に' + monthNames(loveMonths, 4) + 'にその場所を作っておいてください。'
          : ' 2027年はその場所を着実に守るほうが早いです。') },
        { k: '注意パターン', v: cautionText }
      ]
    };

    /* ---- ⑧ 건강운 2027 (냥도사) ---- */
    var giEl = ys.giEl;
    var seasons = ELS.map(function (e) {
      var s = C.SEASON_EL[e];
      var v = s.v;
      if (counts[e] === 0) v += ' この命式は' + JA.el(e) + 'の気が空いているため、この季節は特に注意してください。';
      else if (counts[e] >= 3) v += ' この命式は' + JA.el(e) + 'の気が' + counts[e] + 'つで余るため、この季節に過剰になりやすいです。';
      else if (e === giEl) v += ' 減らすべき気（忌神）の季節なので、無理な日程を避けてください。';
      return { q: s.q, v: v };
    });
    var healthHead = st.label === '신약'
      ? '力の土台が薄い構造 — 2027年は回復を日程に入れてこそ持ちこたえる'
      : st.label === '신강'
        ? '力が余る構造 — 2027年は過労と緊張が体に積もりやすい'
        : 'バランスの取れた構造 — 2027年は季節のリズムさえ守れば無難';
    var healthBody = '体の土台は' + JA.strength(st.label) + 'の構造です。' +
      (weakEls.length
        ? elJoin(weakEls) + 'の気が空き、' + C.HEALTH_EL[weakestEl].organ + '側を先にケアしなければならず、'
        : '五つの気が大きく欠けていないため土台は無難で、') +
      (overEl ? JA.el(overEl) + 'の気が' + counts[overEl] + 'つで余る側が過剰になりやすいです。' : '余る気もないため季節のリズムが核心です。') +
      '減らすべき気（忌神）は' + JA.el(giEl) + 'なので、' + C.SEASON_EL[giEl].q.split(/\s*[·・]\s*/)[0] + 'に無理な日程を集めないことが2027年の健康の核心です。';
    var health = {
      key: 'health', title: '健康運 2027', mark: '命', who: 'nyang', group: 'life',
      head: healthHead,
      body: healthBody,
      line: '健康運は正直に言う。病気になったらお金も何もない。',
      bullets: [
        { k: '体の土台', v: JA.strength(st.label) + ' ・ 弱い側は' + JA.el(weakestEl) + 'の気（' + C.HEALTH_EL[weakestEl].organ + '）' + (overEl ? '、余る側は' + JA.el(overEl) + 'の気' : '') + '。' },
        { k: '2027年 注意する季節', v: C.SEASON_EL[giEl].q + ' — ' + C.SEASON_EL[giEl].v }
      ],
      seasons: seasons
    };

    /* ---- ⑨ 직장·명예·인간관계운 (냥도사) ---- */
    var jeongGwan = ssMap['정관'] || 0, pyeonGwan = ssMap['편관'] || 0;
    var careerKey = (jeongGwan > 0 && pyeonGwan > 0) ? 'both' : jeongGwan > 0 ? 'jeong' : pyeonGwan > 0 ? 'pyeon' : 'none';
    var careerMonths = months.filter(function (m) { return m.ganSS === '정관' || m.ganSS === '편관'; });
    var careerHead = '官星' + g.gwan + 'つ ・ 比劫' + g.bi + 'つ ・ 印星' + g.in + 'つ — ' +
      (careerKey === 'none' ? '自分のやり方で立つ場所' : careerKey === 'jeong' ? '評判がそのまま場所になる構造' : careerKey === 'pyeon' ? 'プレッシャーを実力に変える構造' : '場所とプレッシャーが一緒に来る構造');
    var careerBody = C.LIFE_TEXT.careerGwan[careerKey] + ' ' +
      (g.bi >= 3
        ? '味方（比劫）が' + g.bi + 'つで多く、同僚・競争者がいつも一緒にいます。協業は役割と取り分を先に決めてこそ関係が長持ちします。 '
        : g.bi === 0
          ? '味方（比劫）が薄く一人で働くほうが楽ですが、決定的な瞬間に頼れる同僚をあえて作っておく必要があります。 '
          : '味方（比劫）が' + g.bi + 'つで無難なため、同僚との距離の取り方が関係の核心です。 ') +
      (hasSinsal('천을귀인')
        ? '天乙貴人があり、行き詰まった場所で人が道を開きます。助けを求めることを先延ばしにしないでください。 '
        : '貴人の星は命式にないため、人運は普段の信頼を積んで自分で作るほうです。 ') +
      '2027年は表の気が' + JA.tenGod(ySS) + 'の年で、' +
      (ySS === '정관' || ySS === '편관'
        ? '役職・評価・公式手続きが直接動く年です。名前がかかった仕事に力を注いでください。'
        : ySS === '상관'
          ? '表現が強くなり、目上の人とぶつかりやすい年です。同じ言葉を文書に整えて出すことが名誉を守ります。'
          : '場所の大きな枠は維持され、実力と評判を積むほうが次の場所を作ります。');
    var career = {
      key: 'career', title: '仕事・名誉・人間関係運', mark: '職', who: 'nyang', group: 'life',
      head: careerHead,
      body: careerBody,
      line: '仕事運も現実で言う。評判は一日では積み上がらない。',
      bullets: [
        { k: '場所の質', v: C.LIFE_TEXT.careerGwan[careerKey] },
        { k: '人間関係', v: g.bi >= 3
          ? '同僚・競争者が多い構造なので、役割と取り分を先に決めてください。それが関係を守る方法です。'
          : hasSinsal('천을귀인')
            ? '天乙貴人があり、人によって道が開きます。助けを求め、受けた助けは記録して返してください。'
            : '人運は普段の信頼で作る構造です。約束を守る記録がそのまま評判です。' },
        { k: '2027年 仕事のタイミング', v: careerMonths.length
          ? monthNames(careerMonths, 4) + 'に責任の気が入ってきます。評価・契約・役職の話はこの月に合わせてください。'
          : '2027年に責任の気が集まる月はありません。実力を積んで翌年の場所につなげてください。' }
      ]
    };

    /* ---- ⑩ 학업·자격·이동운 (냥도사) ---- */
    var jeongIn = ssMap['정인'] || 0, pyeonIn = ssMap['편인'] || 0;
    var studyKey = g.in >= 3 ? 'many' : (jeongIn > 0 && pyeonIn > 0) ? 'both' : jeongIn > 0 ? 'jeong' : pyeonIn > 0 ? 'pyeon' : 'none';
    var studyMonths = months.filter(function (m) { return m.ganSS === '정인' || m.ganSS === '편인'; });
    var yeokma = hasSinsal('역마살');
    var studyHead = '印星' + g.in + 'つ ・ 食傷' + g.sik + 'つ' + (yeokma ? ' ・ ' + JA.sinsal('역마살') : '') + ' — ' +
      (studyKey === 'none' ? '体で覚えるほうが早い構造' : studyKey === 'many' ? '学びは余り、実行が課題の構造' : '学びが自分の値段になる構造');
    var studyBody = C.LIFE_TEXT.studyIn[studyKey] + ' ' +
      (hasSinsal('문창귀인') || hasSinsal('학당귀인')
        ? '文字と学びの貴人があるため、試験・文書・コンテンツで成果が出やすい場所です。 '
        : '') +
      (yeokma
        ? '駅馬殺があり、一か所にとどまるより動く時にチャンスが開きます。出張・引っ越し・転職の動きが2027年にも実際の出来事として現れやすいので、移動計画は防御区間を避けて決めてください。'
        : '駅馬の星はないため、頻繁な移動より一か所を深く掘るほうが成果につながります。移動が必要なら攻撃区間に合わせてください。') +
      ' 2027年は表の気が' + JA.tenGod(ySS) + 'の年で、' +
      (ySS === '정인' || ySS === '편인'
        ? '学びと資格が直接力を受ける年です。試験・教育・資格取得をこの年に集めておいてください。'
        : '学ぶより学んだことを使う年です。新しい資格を増やすより、持っている資格を場所とお金に変えてください。');
    var study = {
      key: 'study', title: '学業・資格・移動運', mark: '学', who: 'nyang', group: 'life',
      head: studyHead,
      body: studyBody,
      line: '勉強運はこう。資格は取ることより使うほうが難しい。',
      bullets: [
        { k: '学びの質', v: C.LIFE_TEXT.studyIn[studyKey] },
        { k: '資格のタイミング', v: studyMonths.length
          ? monthNames(studyMonths, 4) + 'に学びの気が入ってきます。試験・教育・資格の日程はこの月に合わせてください。'
          : '2027年に学びの気が集まる月はありません。短期集中コースで必要なものだけ取ってください。' },
        { k: '移動運', v: yeokma
          ? '駅馬殺があり、動く時にチャンスが開きます。引っ越し・転職・出張は防御区間を避けて決めてください。'
          : '一か所を深く掘るほうが合います。移動が必要なら攻撃区間に合わせてください。' }
      ]
    };

    return [spouse, healthMoney, love, health, career, study];
  }

  function buildDomains(core, st, ys, months, daeun, ySS, yJiSS) {
    var g = st.groups, el = st.el, counts = core.counts;
    var DT = C.DOMAIN_TEXT;
    var yGanEl = S.GAN[3].el, yJiEl = S.JI[7].el;
    var yFavGan = favorOf(yGanEl, ys), yFavJi = favorOf(yJiEl, ys);
    var favWord = function (f) { return f === 'yong' ? '用神' : f === 'hui' ? '喜神' : f === 'gi' ? '忌神' : '中立'; };

    var attack = months.filter(function (m) {
      if (m.grade >= 4) return true;
      return m.grade === 3 && (m.ganSS === '편재' || m.ganSS === '정재' || m.ganSS === '식신');
    });
    var defend = months.filter(function (m) {
      if (m.grade === 1) return true;
      return m.grade <= 2 && (m.rel.indexOf('충') >= 0 || m.rel.indexOf('형') >= 0 || m.ganSS === '편관' || m.ganSS === '겁재');
    });
    var best = months.slice().sort(function (a, b) { return b.score - a.score; })[0];
    var worst = months.slice().sort(function (a, b) { return a.score - b.score; })[0];
    var attackText = attack.length ? monthNames(attack, 4) : 'はっきりした攻撃月なし';
    var defendText = defend.length ? monthNames(defend, 4) : '大きな防御月なし';

    /* ---- ① 현금흐름 · 투자 ---- */
    var cashMethod = (g.sik > 0 && g.sik >= g.jae) ? 'sik' : g.jae > 0 ? 'jae' : g.gwan >= 2 ? 'gwan' : 'bi';
    var leakKey = g.bi >= 2 ? 'bi' : g.jae >= 3 ? 'jae' : g.in >= 2 ? 'in' : g.sik >= 3 ? 'sik' : g.gwan >= 3 ? 'gwan' : 'none';
    var leak = C.LEAK_FIX[leakKey];

    var cashHead, cashBody;
    if (g.jae === 0) {
      cashHead = 'お金の気（財星）が表にない構造 — 現金の通り道を直接設計する必要があります';
      cashBody = '八文字にお金と結果を作る気（財星、' + JA.el(el.jae) + '）が表に出ていません。お金がないという意味ではなく、お金が自然に転がってくる構造ではないという意味です。' +
        DT.cashflow.method[cashMethod] + ' 他人が作った盤に乗るやり方は長持ちしません。';
    } else if (g.jae >= 3) {
      cashHead = 'お金の気（財星）' + g.jae + 'つ — 売上は大きいが漏れる穴も大きい構造';
      cashBody = 'お金と結果を作る気が多いため、売上の流れ自体は活発です。ただし漏れる穴もその分大きく、稼いでも残らないパターンが生じやすいです。' +
        '2027年は統制装置（固定貯蓄・出費の上限・共同経営の書面化）を先に作って動いてこそ現金が残ります。';
    } else {
      cashHead = 'お金の気（財星）' + g.jae + 'つ — 着実に積む標準型の現金構造';
      cashBody = 'お金と結果を作る気がバランスよく置かれています。大きな一発より、繰り返される収入と精算を設計する時にいちばん大きく残る構造です。' +
        (attack.length
          ? '2027年は' + monthNames(attack, 4) + 'に現金が動くため、その月に契約・単価・販売を集めるやり方が効率的です。'
          : '2027年は現金が大きく力を受ける月がないため、単価と条件を整えておいて翌年に使うほうがよいです。');
    }

    var cash2027;
    if (ySS === '편인' || ySS === '정인') {
      cash2027 = '2027年は文書・権利・資産の気（印星・' + JA.tenGod(ySS) + '）が入ってくる年です。現金を回すより、登記・権利・資格・設備に使うお金が資産として残ります。この気は現金の回転が遅いため、固定費を下げ、力が乗る月にだけ決済・投資を集めてください。';
    } else if (ySS === '비견' || ySS === '겁재') {
      cash2027 = '2027年は味方の気（比劫・' + JA.tenGod(ySS) + '）が入ってくる年です。自分の取り分を直接確保するほうが有利ですが、人とお金が一緒に分かれやすいです。共同経営・保証・共同購入は書面に残し、現金残高を先に確認してから動いてください。';
    } else if (ySS === '식신' || ySS === '상관') {
      cash2027 = '2027年は才能を取り出して売る気（食傷・' + JA.tenGod(ySS) + '）が入ってくる年です。持っている才能を商品に変えて売るほうがいちばん大きく残ります。作るだけで売らなければ成果が散るため、販売・精算まで一セットに束ねてください。';
    } else if (ySS === '편재' || ySS === '정재') {
      cash2027 = '2027年はお金の気（財星・' + JA.tenGod(ySS) + '）が直接入ってくる年です。チャンスは広く来ますが、管理しなければそのまま抜けていきます。入ってきたお金の一定割合を自動振替で縛るルールを一つ決めておけば、残る商売になります。';
    } else {
      cash2027 = '2027年は責任の気（官星・' + JA.tenGod(ySS) + '）が入ってくる年です。法人・契約・評判がそのまま現金になる構造なので、名前がかかった仕事に力を注げばそのまま収益になります。ルールと手続きを守るほど速く進みます。';
    }
    cash2027 += ' 2027年の気は' + favWord(yFavGan) + '・' + favWord(yFavJi) + 'にかかっているため、' +
      (yFavGan === 'gi' || yFavJi === 'gi'
        ? '入ってくるお金より出ていくお金を先に止めるほうが勝ちます。'
        : '入ってくる流れを受け止めやすいほうです。');

    var cashflow = {
      key: 'cashflow', title: '現金収支・投資', mark: '銭', who: 'yang', group: 'money',
      line: 'お金が入ってくる門から見せてあげるよ。福袋は満たすことと同じくらい守ることが大事だよ。',
      head: cashHead,
      body: cashBody,
      bullets: [
        { k: '稼ぎの構造', v: DT.cashflow.method[cashMethod] },
        { k: '漏れる穴', v: leak.leak },
        { k: '現金ルール', v: leak.cash },
        { k: '2027年の投資', v: cash2027 }
      ],
      attack: attack, defend: defend, best: best
    };

    /* ---- ② 사업 · 수익모델 ---- */
    var modelKey = (g.sik >= 1 && g.sik >= g.jae) ? 'sik'
      : g.jae >= 2 ? 'jae'
        : g.gwan >= 2 ? 'gwan'
          : g.in >= 2 ? 'in' : 'bi';
    var bizSub = {
      sik: '作ったものを売る構造', jae: '取引を直接握る構造', gwan: '制度の中で場所を取る構造',
      in: '専門性と権利で稼ぐ構造', bi: '自分の名前をかける構造'
    }[modelKey];

    var bizBody = DT.business.model[modelKey] + ' ' +
      'この命式には表現（食傷）' + g.sik + ' ・ お金（財星）' + g.jae + ' ・ 責任（官星）' + g.gwan + ' ・ 学び（印星）' + g.in + ' ・ 味方（比劫）' + g.bi + 'があります。' +
      (g.sik >= 1 && g.jae >= 1
        ? '作る力と売る通り道が一緒にあるため、商品化に有利です。'
        : '作ることと販売のどちらか一方が空いているため、足りない側を人や契約で先に満たす必要があります。') +
      (g.gwan === 0
        ? '法人・契約・資格のような制度が薄く、規模が大きくなるほど書類と手続きを代わりに引き受けてくれる人が必要です。'
        : '制度の気があるため、契約と資格を整えるほど信頼がそのまま営業になります。');

    var biz2027;
    if (ySS === '식신' || ySS === '상관') {
      biz2027 = '2027年は自分が作ったものが市場に出る年です。商品リスト・価格表・販売ページをこの年に完成させておけば、翌年の売上の土台になります。';
    } else if (ySS === '편재' || ySS === '정재') {
      biz2027 = '2027年は取引と単価が直接動く年です。新しい事業を広げるより、既存取引先の単価・数量を上げるほうが速く残ります。';
    } else if (ySS === '정관' || ySS === '편관') {
      biz2027 = '2027年は法人・契約・資格が力を受ける年です。契約書と規約を整え、公式手続きを通過させることに力を注げば、そのまま収益になります。';
    } else if (ySS === '정인' || ySS === '편인') {
      biz2027 = '2027年は専門性と権利が力を受ける年です。新しい盤面を広げるより、一つの井戸を深く掘って自分の値段を上げるポジショニングが合います。ただし検討が長引くとチャンスを逃すため、期限を置いてください。';
    } else {
      biz2027 = '2027年は自分の名前をかけて盤面を組む年です。単独契約が有利ですが、共同経営の提案は持分・役割を文書に残してから答えてください。';
    }

    var business = {
      key: 'business', title: '事業・収益モデル', mark: '業', who: 'yang', group: 'money',
      line: 'あなたの命式に合う稼ぎ方は別にあるよ。他人のやり方を真似すると福が漏れるものだよ。',
      head: C.MONEY_NAMES.model[modelKey] + ' — ' + bizSub,
      body: bizBody,
      bullets: [
        { k: '収益モデル', v: DT.business.model[modelKey] },
        { k: '売るもの', v: DT.business.scope[modelKey] },
        { k: '2027年の事業', v: biz2027 }
      ]
    };

    /* ---- ③ 계약 · 문서 · 리스크 관리 ---- */
    var contractKey = g.gwan >= 2 ? 'gwan'
      : g.in >= 2 ? 'in'
        : g.jae >= 2 ? 'jae'
          : g.bi >= 2 ? 'bi' : 'sik';
    var yRel = S.relation(core.dayJi, 7);
    var relKey = yRel.length ? yRel[0] : 'none';
    var contractHead = C.MONEY_NAMES.contract[contractKey] + ' — ' +
      (relKey === 'none' ? '2027年の契約は大きな枠を維持' : '2027年に' + relJoin(yRel) + 'がかかった場所');

    var contractBody = DT.contract.style[contractKey] + ' ' + DT.contract.risk[contractKey] + ' ' + C.CONTRACT_REL[relKey];

    var contractTiming = relKey === '충' || relKey === '형' || relKey === '파' || relKey === '해'
      ? '大きな契約は' + attackText + 'に署名・押印し、' + defendText + 'には条件変更・名義変更を先延ばしにしてください。'
      : '契約は' + attackText + 'に署名・押印し、' + defendText + 'には既存契約を点検するほうが安全です。';

    var contract = {
      key: 'contract', title: '契約・文書・リスク', mark: '契', who: 'yang', group: 'money',
      line: '実印を押す日にも福が分かれるんだよ。署名・押印の前にこの場所から見て。',
      head: contractHead,
      body: contractBody,
      bullets: [
        { k: '契約のやり方', v: DT.contract.style[contractKey] },
        { k: '文書の安全装置', v: DOC_SAFE[contractKey] },
        { k: '2027年 契約のタイミング', v: contractTiming },
        { k: '繰り返される弱点', v: DT.contract.risk[contractKey] }
      ]
    };

    /* ---- ④ 부동산 · 자산 증식 ---- */
    var assetKey = g.in >= 2 ? 'in'
      : g.jae >= 2 ? 'jae'
        : g.gwan >= 2 ? 'gwan'
          : g.bi >= 2 ? 'bi' : 'sik';
    var toCount = counts['토'];
    var assetYear;
    if (toCount >= 3) {
      assetYear = '2027年の未・土まで重なり、不動産・土の資産の気が強くなります。取得のタイミングはよいですが、固定資産税・管理費・修繕積立金も一緒に大きくなるため、購入前に住宅ローンの返済を含めた3年分のキャッシュフローを数字で計算してください。';
    } else if (toCount === 0) {
      assetYear = '土の気が薄いため、不動産は直接保有より権利・キャッシュフローを確認するほうが安全です。大きな購入より、賃貸で暮らしながら土地勘を積むか、少額投資から始めて感覚を積んでください。マンションでも一戸建てでも、立地と地盤を先に見てください。';
    } else {
      assetYear = '土の気が無難なため、不動産は急がなくても大丈夫です。' + attackText + 'にマンション・一戸建ての物件を見て日当たりとハザードマップを確認し、' + defendText + 'には契約を先延ばしにするほうが安全です。';
    }

    var assetHead = C.MONEY_NAMES.asset[assetKey] + ' — 土の気' + toCount + 'つ ・ 印星' + g.in + ' ・ 財星' + g.jae;
    var assetBody = DT.assets.path[assetKey] + ' ' +
      (g.in > 0
        ? '文書・権利の気（印星）が' + g.in + 'つあり、登記・権利関係を直接読む力があります。'
        : '文書・権利の気（印星）が薄いため、登記・権利関係は専門家（司法書士・税理士）と一緒に確認する必要があります。') +
      assetYear;

    var assets = {
      key: 'assets', title: '不動産・資産形成', mark: '宅', who: 'yang', group: 'money',
      line: '家と資産は方位からだよ。日当たり・駅近・地盤まで見て、あなたの気が満たされる側に座ってこそお金が漏れにくいよ。',
      head: assetHead,
      body: assetBody,
      bullets: [
        { k: '合う資産', v: DT.assets.path[assetKey] },
        { k: '不動産のタイミング', v: assetYear },
        { k: '名義・権利チェック', v: DT.assets.check[assetKey] }
      ],
      fengshui: buildFengshui(core, ys)
    };

    var extra = buildExtraSections(core, st, ys, months, ySS, yJiSS, defend);
    var byKey = {};
    extra.forEach(function (d) { byKey[d.key] = d; });

    return {
      list: [cashflow, business, contract, assets].concat(extra),
      cashflow: cashflow, business: business, contract: contract, assets: assets,
      spouse: byKey.spouse, healthmoney: byKey.healthmoney,
      love: byKey.love, health: byKey.health, career: byKey.career, study: byKey.study,
      wealth: cashflow
    };
  }

  /* ---------- 돈 새는 구멍 & 현실 보완 전략 ---------- */

  function buildLeakFix(core, st, ys, months) {
    var g = st.groups;
    var cand = [
      { key: 'bi', over: g.bi - 2 },
      { key: 'jae', over: g.jae - 3 },
      { key: 'in', over: g.in - 2 },
      { key: 'sik', over: g.sik - 3 },
      { key: 'gwan', over: g.gwan - 3 }
    ].filter(function (x) { return x.over >= 0; });
    cand.sort(function (a, b) { return b.over - a.over; });

    var keys = cand.slice(0, 2).map(function (x) { return x.key; });
    if (!keys.length) keys = ['none'];

    var leaks = keys.map(function (k) {
      var d = C.LEAK_FIX[k];
      return { key: k, title: d.title, leak: d.leak };
    });
    var primary = C.LEAK_FIX[keys[0]];

    var yRel = S.relation(core.dayJi, 7);
    var relKey = yRel.length ? yRel[0] : 'none';

    return {
      head: primary.title,
      lead: 'この命式でお金が漏れる場所と、契約が繰り返しこじれるパターンを先に指摘しました。以下の4行は今日からそのまま適用できる現実的な補完ルールです。',
      leaks: leaks,
      contract: C.CONTRACT_REL[relKey],
      fixes: [
        { k: '契約のやり方', v: primary.contract },
        { k: '精算・現金ルール', v: primary.cash },
        { k: '必要なパートナー・役割', v: primary.partner },
        { k: '避ける取引・投資', v: primary.avoid }
      ]
    };
  }

  /* ---------- 원국 심층 해부 ---------- */

  var POS_DEF = [
    { key: 'year', label: '년주', palace: '幼少期・ルーツ', range: '0〜15歳' },
    { key: 'month', label: '월주', palace: '青年期・社会', range: '16〜30歳' },
    { key: 'day', label: '일주', palace: '自分・配偶者', range: '31〜45歳' },
    { key: 'hour', label: '시주', palace: '晩年・子ども', range: '46歳〜' }
  ];

  var REL_AREA = {
    'year-month': '家柄と社会がかみ合う地点',
    'year-day': '幼少期の習慣が今の自分に残った場所',
    'year-hour': '家柄と晩年が遠い距離でつながる地点',
    'month-day': '職場と自分の場所・配偶者がかみ合う地点',
    'month-hour': '社会と晩年がつながる地点',
    'day-hour': '配偶者と子ども・晩年がかみ合う地点'
  };

  var LABEL_KEY = { '년주': 'year', '월주': 'month', '일주': 'day', '시주': 'hour' };

  /* 받침에 맞춰 조사만 붙인다: josaS('을','이','가') → '이' */
  function josaS(word, withB, withoutB) {
    var ch = String(word).charAt(String(word).length - 1);
    var c = ch.charCodeAt(0);
    if (c < 0xAC00 || c > 0xD7A3) return withoutB;
    return ((c - 0xAC00) % 28 !== 0) ? withB : withoutB;
  }

  function pairArea(a, b) {
    var ka = LABEL_KEY[a], kb = LABEL_KEY[b];
    if (!ka || !kb) return '';
    var order = ['year', 'month', 'day', 'hour'];
    if (order.indexOf(ka) > order.indexOf(kb)) { var t = ka; ka = kb; kb = t; }
    return REL_AREA[ka + '-' + kb] || '';
  }

  function buildWonguk(core, st, ssMap) {
    var p = core.pillarName, dg = core.dayGan;
    var gmDay = S.gongmang(core.dayIndex);
    var gmYear = S.gongmang(S.pillarIndex(core.yearPillar));
    var rel = S.scanRelations(core);

    function branchText(arr) {
      return arr.map(function (j) { return JA.kanji(S.JI[j].han); }).join('・');
    }

    var rows = [];
    POS_DEF.forEach(function (d) {
      var pl = p[d.key];
      if (!pl) return;
      var hidden = S.janganSipsung(dg, pl.ji);
      var uns = S.unsung(dg, pl.ji);
      rows.push({
        key: d.key, label: d.label, palace: d.palace, range: d.range,
        ganH: pl.ganH, ganHan: pl.ganHan, ganSS: pl.sipsungGan, ganEl: pl.elGan,
        jiH: pl.jiH, jiHan: pl.jiHan, jiSS: pl.sipsungJi, jiEl: pl.elJi,
        hidden: hidden, unsung: uns,
        gongmang: gmDay.indexOf(pl.ji) >= 0,
        gongmangYear: gmYear.indexOf(pl.ji) >= 0
      });
    });

    var gmPillars = rows.filter(function (r) { return r.gongmang; }).map(function (r) { return r.label; });
    var gmYearPillars = rows.filter(function (r) { return r.gongmangYear; }).map(function (r) { return r.label; });

    /* 2027 정미년 — 12운성 · 공망 */
    var uns2027 = S.unsung(dg, 7);
    var uns2027Text = C.UNSUNG_TEXT[uns2027.name];
    var y2027Gongmang = gmDay.indexOf(7) >= 0;

    /* 격국 */
    var gk = S.gyeokguk(core);
    var gt = C.GYEOK_TEXT[gk.name] || { head: JA.gyeok(gk.name), body: '' };
    var SS_GLOSS = {
      비견: '自分の主観と競争の気', 겁재: '取り分を分ける競争の気',
      식신: '才能を楽に取り出して使う気', 상관: '表現して表に出す気',
      편재: '大きく出入りするお金の気', 정재: '着実に積み上がるお金の気',
      편관: '強く締めつけてくる責任とプレッシャーの気', 정관: 'まっすぐな責任と評判の気',
      편인: '人と違って深掘りする学びの気', 정인: '学んで助けを受ける気'
    };
    var gyeokBody = '生まれた月の地支' + JA.branch(gk.monthJiH) + 'の中の中心の気である' +
      JA.stem(gk.jeonggiH) + 'が、自分（日干）に対して' +
      JA.tenGod(gk.ss) + '（' + (SS_GLOSS[gk.ss] || '') + '）として作用し、' + JA.gyeok(gk.name) + 'が立ちます。';
    gyeokBody += gk.tugan
      ? 'この中心の気' + JA.stem(gk.jeonggiH) + 'が' + gk.tuganPillars.map(function (x) { return JA.pos(x); }).join('・') + 'の柱の表の文字（天干）にもそのまま上がっているため、性格の骨格が表にもはっきり見えます。'
      : 'この中心の気は表の文字（天干）に上がっていないため、性格の骨格が外に現れるより内側で静かに働きます。';
    if (gk.junggi) {
      var jt = C.SS_TRAIT[gk.junggi.ss] || '';
      gyeokBody += '同じ地支の中の二番目の気' + JA.stem(gk.junggi.h) + '（' + JA.tenGod(gk.junggi.ss) + '）も一緒に敷かれ、' +
        jt + 'が格の質を加えます。';
    }
    gyeokBody += gt.body;

    /* 십성 구조 패턴 */
    var sik = ssMap['식신'] + ssMap['상관'];
    var jae = ssMap['편재'] + ssMap['정재'];
    var gwan = ssMap['편관'] + ssMap['정관'];
    var in_ = ssMap['편인'] + ssMap['정인'];
    var bi = ssMap['비견'] + ssMap['겁재'];
    var flags = {
      식상생재: sik >= 1 && jae >= 1,
      관인상생: gwan >= 1 && in_ >= 1,
      살인상생: ssMap['편관'] >= 1 && in_ >= 1,
      재다신약: jae >= 3 && st.label === '신약',
      비겁다자: bi >= 3,
      무재: jae === 0,
      무관: gwan === 0,
      관살혼잡: ssMap['정관'] >= 1 && ssMap['편관'] >= 1,
      식상다자: sik >= 3,
      인성과다: in_ >= 3
    };
    var patterns = [];
    Object.keys(C.PATTERN_TEXT).forEach(function (k) {
      if (!flags[k]) return;
      var t = C.PATTERN_TEXT[k];
      patterns.push({ key: k, name: t.name, head: t.head, body: t.body });
    });
    if (!patterns.length) {
      patterns.push({
        key: 'balanced', name: '中和・バランス', head: 'どの力も過剰ではない構造',
        body: '五行と通変星が大きく偏っていません。強みが突出しない代わりに弱点も少なく、環境と選択によって結果が変わります。どの年に何をするか選ぶ目が、この命式の財産です。'
      });
    }

    /* 합·충·형·파·해 */
    var relItems = [];
    function pushRel(r, groupKey) {
      var t = C.REL_TEXT[r.type] || { head: r.type, body: '' };
      var area = pairArea(r.a, r.b);
      relItems.push({
        type: r.type, name: r.name, a: r.a, b: r.b, adjacent: r.adjacent !== false,
        head: t.head,
        body: t.body + (area ? ' ' + area + 'です。' : '')
      });
    }
    rel.gan.forEach(function (r) { pushRel(r); });
    rel.ji.forEach(function (r) { pushRel(r); });
    rel.groups.forEach(function (g) {
      var t = C.REL_TEXT[g.type] || { head: g.type, body: '' };
      relItems.push({
        type: g.type, name: g.name, a: g.pillars.join('·'), b: '', adjacent: true,
        head: relName(g.name, g.type) + ' — ' + t.head,
        body: t.body + ' ' + g.pillars.map(function (x) { return JA.pos(x); }).join('・') + 'の' +
          g.branches.map(function (x) { return JA.branch(x); }).join('') + 'が' + JA.el(g.el) + 'の気で結ばれます。'
      });
    });

    /* 이 주에 걸린 관계 */
    var touch = {};
    relItems.forEach(function (r) {
      if (r.b) {
        [r.a, r.b].forEach(function (lab) {
          touch[lab] = touch[lab] || [];
          touch[lab].push(r.name);
        });
      } else {
        r.a.split('·').forEach(function (lab) {
          touch[lab] = touch[lab] || [];
          touch[lab].push(r.name);
        });
      }
    });

    /* 신살 — 같은 신살이 여러 기준에서 잡히면 한 장으로 합친다 */
    var rawSinsal = S.scanSinsal(core);
    var merged = [];
    rawSinsal.forEach(function (s) {
      var hit = null;
      for (var i = 0; i < merged.length; i++) {
        if (merged[i].key === s.key) { hit = merged[i]; break; }
      }
      if (hit) {
        if (hit.bases.indexOf(s.base) < 0) hit.bases.push(s.base);
        s.pillars.forEach(function (p) { if (hit.pillars.indexOf(p) < 0) hit.pillars.push(p); });
      } else {
        merged.push({
          key: s.key, name: s.name, han: s.han, kind: s.kind,
          bases: [s.base], pillars: s.pillars.slice()
        });
      }
    });

    var kindOrder = { good: 0, neutral: 1, caution: 2 };
    var sinsal = merged.slice().sort(function (a, b) {
      return (kindOrder[a.kind] || 1) - (kindOrder[b.kind] || 1);
    }).map(function (s) {
      var t = C.SINSAL_TEXT[s.key] || { head: JA.sinsal(s.name), body: '' };
      return {
        key: s.key, name: s.name, han: s.han, base: s.bases.join(' · '), pillars: s.pillars,
        kind: s.kind, head: t.head, body: t.body
      };
    });

    /* 겉과 속 */
    var gans = rows.filter(function (r) { return r.key !== 'day'; });
    var ganCount = {};
    gans.forEach(function (r) { ganCount[r.ganSS] = (ganCount[r.ganSS] || 0) + 1; });
    var ganTop = Object.keys(ganCount).sort(function (a, b) { return ganCount[b] - ganCount[a]; })[0] || '비견';
    var ganList = gans.map(function (r) { return JA.stem(r.ganH) + '（' + JA.tenGod(r.ganSS) + '）'; }).join(' ・ ');

    var hw = {};
    rows.forEach(function (r) {
      r.hidden.forEach(function (h) {
        var w = h.role === '정기' ? 3 : h.role === '중기' ? 2 : 1;
        hw[h.ss] = (hw[h.ss] || 0) + w;
      });
    });
    var hidTop = Object.keys(hw).sort(function (a, b) { return hw[b] - hw[a]; })[0] || ganTop;
    var mainHiddenAll = [];
    rows.forEach(function (r) {
      var last = r.hidden[r.hidden.length - 1];
      if (last) mainHiddenAll.push(last.h);
    });

    var outer = {
      head: '表に見える自分 — 天干 ' + ganList,
      body: '天干は八文字のうち上の四文字で、人に会う時に外から先に読まれる場所です。' + ganList + 'が現れ、' +
        (C.SS_TRAIT[ganTop] || '') + 'が第一印象になります。' +
        (ganCount[ganTop] >= 2
          ? '同じ気が' + ganCount[ganTop] + 'つ重なり、その性質が初対面の人にも強く刻まれます。'
          : '一文字ずつ違う質で立っているため、相手によって違う顔が出ます。') +
        ' ただし天干は包装でもあるため、ここで見える姿と実際の判断が違う場合があります。'
    };
    var inner = {
      head: '内側に敷かれた自分 — 蔵干 ' + mainHiddenAll.map(function (x) { return JA.stem(x); }).join('・'),
      body: '地支（下の四文字）は表の文字より内側を多く含みます。その中に隠れている文字（蔵干）の中でいちばん重いのは' + JA.tenGod(hidTop) +
        'で、' + (C.SS_TRAIT[hidTop] || '') +
        'が実際の判断と行動の底に敷かれています。' +
        (hidTop === ganTop
          ? '表と内側が同じ質なので、見える姿と実際が大きくずれません。一貫性がこの命式の武器です。'
          : '表は' + JA.tenGod(ganTop) + '、内側は' + JA.tenGod(hidTop) + 'で質が違います。最初は' +
            (C.SS_TRAIT[ganTop] || '') + '側に見えますが、近づくほど' + (C.SS_TRAIT[hidTop] || '') +
            '側が現れます。この隔たりを知る人がこの命式をいちばん正確に読みます。') +
        (st.label === '신약' ? ' 日干の力が弱いほうなので、内側の気が表に上がってくるまで時間がかかります。' : '')
    };

    /* 4대 궁 */
    var palaces = rows.map(function (r) {
      var t = C.PALACE_TEXT[r.key];
      var lead = t ? t.lead : '';
      var mainHidden = r.hidden[r.hidden.length - 1];
      var trait = C.SS_TRAIT[r.ganSS] || '';
      var ganLine = r.key === 'day'
        ? '表の文字（天干）' + JA.stem(r.ganH) + 'は自分自身（日干）です。この場所がそのまま「自分」で、下の文字' + JA.branch(r.jiH) + 'が自分が座る場所です。'
        : '表の文字（天干）' + JA.stem(r.ganH) + 'が' + JA.tenGod(r.ganSS) + '（自分を基準に見た気の名前）として立ち、' + trait + 'でこの場所を使います。';
      var unsLine = '下の文字' + JA.branch(r.jiH) + 'は気の段階で' + JA.unsung(r.unsung.name) + ' — ' +
        ((C.UNSUNG_TEXT[r.unsung.name] || {}).short || '') + '。';
      var hidTrait = mainHidden ? (C.SS_TRAIT[mainHidden.ss] || '') : '';
      var roleJa = { '초기': '初気', '중기': '中気', '정기': '正気' };
      var hidLine = 'その中に隠れた文字（蔵干）としては、' + r.hidden.map(function (h) {
        return (roleJa[h.role] || h.role) + ' ' + JA.stem(h.h) + '（' + JA.tenGod(h.ss) + '）';
      }).join(' ・ ') + 'が敷かれ、' +
        (hidTrait ? hidTrait + 'がこの場所の実際の原動力です。' : 'います。');
      var gmLine = r.gongmang
        ? '空亡（空いて満たされにくい場所）に入ります。ここで得ようとするより、他の場所で満たすほうがよいです。'
        : (r.gongmangYear ? '年柱基準の空亡（空いて満たされにくい場所）にかかっています。家柄・幼少期の取り分が空いているため、自分で作らなければならない場所です。' : '');
      var relLine = '';
      if (touch[r.label] && touch[r.label].length) {
        var lastRel = touch[r.label][touch[r.label].length - 1];
        relLine = '他の柱とは' + touch[r.label].map(function (x) { return relName(x); }).join('、') +
          'で絡んでいるため、この場所の仕事がその関係を通して実際の出来事として現れます。';
      }
      return {
        key: r.key, title: t ? t.title : JA.pos(r.label), label: r.label,
        palace: r.palace, range: r.range,
        head: (r.key === 'day' ? '日干（自分）' : JA.tenGod(r.ganSS) + 'の表') + ' ・ ' + (mainHidden ? JA.tenGod(mainHidden.ss) + 'の内側' : ''),
        body: [lead, ganLine, unsLine, hidLine, gmLine, relLine].filter(Boolean).join(' ')
      };
    });

    return {
      rows: rows,
      palaces: palaces,
      outer: outer,
      inner: inner,
      gyeok: {
        name: gk.name, ss: gk.ss,
        monthJiH: gk.monthJiH, monthJiHan: gk.monthJiHan,
        jeonggiH: gk.jeonggiH, jeonggiHan: gk.jeonggiHan,
        tugan: gk.tugan, tuganPillars: gk.tuganPillars,
        head: gt.head, body: gyeokBody
      },
      patterns: patterns,
      relations: relItems,
      relationCount: relItems.length,
      sinsal: sinsal,
      gongmang: {
        dayBranches: gmDay.map(function (j) { return { h: S.JI[j].h, han: S.JI[j].han }; }),
        yearBranches: gmYear.map(function (j) { return { h: S.JI[j].h, han: S.JI[j].han }; }),
        dayText: branchText(gmDay), yearText: branchText(gmYear),
        pillars: gmPillars, yearPillars: gmYearPillars
      },
      year2027: {
        unsung: uns2027, unsungShort: uns2027Text ? uns2027Text.short : '',
        unsungBody: uns2027Text ? uns2027Text.body : '',
        gongmang: y2027Gongmang,
        note: y2027Gongmang
          ? '2027年 丁未の未が自分の空亡（空いて満たされにくい場所）に入ります。その年に掴んだチャンスが満たされず過ぎ去りやすいため、広げるより残す仕事に集中するほうがよいです。'
          : '2027年 丁未の未は自分の空亡に入らないため、その年の動きが実際の結果として残りやすい場所です。'
      }
    };
  }

  /* ---------- build ---------- */

  function build(core, opt) {
    opt = opt || {};
    var now = opt.now ? new Date(opt.now) : new Date();
    var dayGan = core.dayGan;
    var dm = C.DAY_MASTER[S.GAN[dayGan].h];
    var ilju = C.ILJU[core.dayIndex];

    /* 오행 분석 */
    var counts = core.counts, ratio = core.ratio;
    var elList = S.ELEMENTS.map(function (el) {
      return {
        el: el, han: C.ELEMENT_INFO[el].han, key: C.ELEMENT_INFO[el].key,
        color: C.ELEMENT_INFO[el].color,
        count: counts[el], pct: ratio[el]
      };
    });
    var sorted = elList.slice().sort(function (a, b) { return b.count - a.count; });
    var top = sorted[0], second = sorted[1];
    var zeros = elList.filter(function (e) { return e.count === 0; });
    var maxCnt = top.count;

    var balanceTitle, balanceBody;
    if (zeros.length >= 2 || maxCnt >= 4) {
      balanceTitle = '一方へ大きく傾いた構造';
      balanceBody = JA.elYomi(top.el) + 'の気が' + top.count + 'つでいちばん強く、' +
        (zeros.length ? (elJoin(zeros.map(function (z) { return z.el; })) + 'の気がまったくありません。') : '') +
        '強みは確かですが、その力に頼る習慣ができると弱い側から漏れやすくなります。不足した' +
        JA.el(zeros.length ? zeros[0].el : sorted[sorted.length - 1].el) + 'の気を人・環境・ルーティンで補うことが、この命式の核心の処方です。';
    } else if (maxCnt <= 2) {
      balanceTitle = '五行が均等に混ざった構造';
      balanceBody = '五つの気が大きく偏っていません。一か所に集まらないため判断が均等で、環境が変わっても適応が速いです。その代わり、一つのことに没頭する力は相対的に弱いため、自分で期限と目標を決めて没入を作る必要があります。';
    } else {
      balanceTitle = JA.el(top.el) + 'の気が導く構造';
      balanceBody = JA.el(top.el) + '（' + top.count + 'つ）と' + JA.el(second.el) + '（' + second.count + 'つ）が中心を取っています。' +
        'この二つの気が無意識の判断基準になるため、うまく使えば人を読んで盤面を組む感覚になり、間違って使えば同じ失敗を繰り返す理由になります。';
    }

    /* 십성 */
    var ss = sipsungMap(core);
    var jae = ss.map['편재'] + ss.map['정재'];
    var sik = ss.map['식신'] + ss.map['상관'];
    var bi = ss.map['비견'] + ss.map['겁재'];
    var in_ = ss.map['편인'] + ss.map['정인'];
    var gwan = ss.map['편관'] + ss.map['정관'];

    /* 신강/신약 · 용신 */
    var st = S.strength(core);
    var ys = buildYongsin(core, st);
    var stText = C.STRENGTH_TEXT[st.level];
    var strength = {
      label: st.label,
      level: st.level,
      levelText: stText.head,
      body: stText.body,
      ratio: st.ratio,
      support: st.support,
      drain: st.drain,
      deukryeong: st.deukryeong,
      deukji: st.deukji,
      deukse: st.deukse,
      detail: st.detail,
      groups: st.groups,
      dmEl: st.dmEl
    };

    /* 2027 세운 */
    var y2027Gan = 3; /* 丁 */
    var y2027Ji = 7;  /* 未 */
    var ySS = S.sipsung(dayGan, y2027Gan);
    var yJiSS = S.sipsungJi(dayGan, y2027Ji);
    var yRel = S.relation(core.dayJi, y2027Ji);
    var yGanTheme = C.Y2027_GAN[ySS];

    /* 대운 */
    var daeun = buildDaeun(core, st, ys, now);

    /* 월별 */
    var months = buildMonthly(core, st, ys);
    var quarters = buildQuarters(months);
    var domains = buildDomains(core, st, ys, months, daeun, ySS, yJiSS);
    var wonguk = buildWonguk(core, st, ss.map);
    var leakFix = buildLeakFix(core, st, ys, months);

    var attack = domains.wealth.attack;
    var defend = domains.wealth.defend;
    var avoid = months.filter(function (m) {
      return m.grade === 1 || m.rel.indexOf('충') >= 0 || m.rel.indexOf('형') >= 0;
    });
    var best = domains.wealth.best;

    /* 재물 그릇 (기존 호환) */
    var wealthHead = domains.wealth.head;
    var wealthBody = domains.wealth.body;

    /* 귀인 방위 */
    var cheon = CHEONEUL[dayGan];
    var noble = cheon.map(function (j) {
      return { ji: S.JI[j].h, han: S.JI[j].han, dir: DIR_NAME[j] };
    });
    var clashDir = yRel.indexOf('충') >= 0 ? DIR_NAME[y2027Ji] : null;

    /* 2027 총운 한 줄 */
    var oneLine = '2027年 丁未 — ' + yGanTheme.title;

    return {
      core: core,
      dayMaster: dm,
      ilju: { title: ilju.t, body: ilju.b, key: ilju.k },
      elements: elList,
      balance: { title: balanceTitle, body: balanceBody, top: top, weakest: sorted[sorted.length - 1], zeros: zeros },
      sipsung: { map: ss.map, rows: ss.rows, jae: jae, sik: sik, bi: bi, in_: in_, gwan: gwan },
      strength: strength,
      yongsin: ys,
      wonguk: wonguk,
      y2027: {
        gan: '丁', ji: '未',
        ganSS: ySS, jiSS: yJiSS, rel: yRel,
        title: yGanTheme.title,
        body: yGanTheme.b + ' ' + strengthSS(st, ySS) +
          ((ss.map[ySS] || 0) === 0
            ? ' 命式には' + JA.tenGod(ySS) + 'の気がなく、2027年に初めて入ってくる気なので体感がはっきりします。'
            : ' 命式にも' + JA.tenGod(ySS) + 'の気が' + ss.map[ySS] + 'つあり、慣れた気がもう一度乗る年です。'),
        env: C.Y2027_JI[yJiSS],
        oneLine: oneLine
      },
      wealth: {
        head: wealthHead, body: wealthBody,
        attack: attack, defend: defend, best: best
      },
      domains: domains,
      leakFix: leakFix,
      daeun: daeun,
      months: months,
      quarters: quarters,
      avoid: { months: avoid, dir: clashDir },
      noble: { list: noble, dir: clashDir },
      meta: {
        total: core.total,
        jae: jae, sik: sik, bi: bi, in_: in_, gwan: gwan,
        age: daeun.age
      }
    };
  }

  /* BASE_SCORE·REL_ADJ는 SEO 일주 페이지 생성기(scripts/build_seo.py)도 같은 규칙을 쓰도록 함께 공개한다. */
  root.Report = {
    build: build, DIR_NAME: DIR_NAME, gradeOf: gradeOf,
    BASE_SCORE: BASE_SCORE, REL_ADJ: REL_ADJ,
    DOHWA: DOHWA, CHEONEUL: CHEONEUL, favorOf: favorOf
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Report;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
