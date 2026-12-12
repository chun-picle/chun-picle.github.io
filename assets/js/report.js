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

  var DIR_NAME = ['북', '북북동', '동북동', '동', '동남동', '남남동',
    '남', '남남서', '서남서', '서', '서북서', '북북서'];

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
    비견: '독립사업·경쟁의 기운', 겁재: '지출·몫의 변수가 되는 기운',
    식신: '아이템·현금창출의 기운', 상관: '영업·표현의 기운',
    편재: '유동현금·큰돈의 기운', 정재: '고정수입·정산의 기운',
    편관: '압박·리스크의 기운', 정관: '법인·계약·제도의 기운',
    편인: '문서·권리의 기운', 정인: '부동산·후원의 기운'
  };
  function ssShort(name) {
    return name + (SS_SHORT[name] ? '(' + SS_SHORT[name] + ')' : '');
  }

  /* 신강/중화/신약 분기 키 — STRENGTH_SS 조회용 */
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
      bi: '나와 같은 편, 내 주관·추진의 기운',
      in: '배움·생각·도움받는 기운',
      sik: '아이디어·표현·실행의 기운',
      jae: '돈과 결과를 만드는 기운',
      gwan: '직장·책임·사회적 기준의 기운'
    };
    var kindLabel = { bi: '비겁', in: '인성', sik: '식상', jae: '재성', gwan: '관성' };
    function g5(kind, elName) {
      return elName + '(' + kindLabel[kind] + ' · ' + kindGloss[kind] + ')';
    }

    if (st.label === '신강') {
      if (g.gwan > 0) {
        yongEl = el.gwan; huiEl = el.jae;
        reason = '내 힘이 넘치는 편(신강)인데, 책임의 기운 ' + g5('gwan', yongEl) + '이 ' + g.gwan + '개 있어 넘치는 힘을 받아낼 그릇이 이미 있습니다. 그 힘을 일·직책·평판으로 쏟아내는 것이 가장 자연스럽고, 안으로만 쓰면 고집과 소모로 돌아섭니다.';
      } else if (g.jae > 0) {
        yongEl = el.jae; huiEl = el.sik;
        reason = '내 힘이 넘치는 편(신강)인데 책임의 기운이 얇습니다. 이때는 돈과 결과의 기운 ' + g5('jae', yongEl) + '으로 힘을 밖에 쓰는 편이 좋습니다. 내가 직접 다루는 돈이라 통제가 관건입니다.';
      } else {
        yongEl = el.sik; huiEl = el.bi;
        reason = '내 힘이 넘치는데 돈과 책임의 기운이 모두 얇습니다. 이때는 아이디어·표현의 기운 ' + g5('sik', yongEl) + '으로 재능을 밖에 풀어내는 것이 처방입니다. 만들고 표현하는 일이 곧 힘을 빼는 장치입니다.';
      }
      giEl = el.in;
    } else if (st.label === '신약') {
      if (g.in > 0) {
        yongEl = el.in; huiEl = el.bi;
        reason = '내 힘이 얇은 편(신약)인데, 배움의 기운 ' + g5('in', yongEl) + '이 ' + g.in + '개 있습니다. 공부·자격·사람의 도움으로 뿌리를 채우는 것이 먼저이고, 돈을 쫓기 전에 몸값과 기반을 올려야 힘이 남습니다.';
      } else {
        yongEl = el.bi; huiEl = el.in;
        reason = '내 힘도 얇고 배움의 기운도 얇은 편이라, 나와 같은 편 ' + g5('bi', yongEl) + '의 힘으로 서야 합니다. 동료·가족·협력자를 곁에 두고, 혼자 다 짊어지면 재능보다 체력이 먼저 바닥납니다.';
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
      reason = '나를 돕는 힘과 소모되는 힘이 비슷해 균형이 잡힌 편(중화)입니다. 이때는 가장 얇은 ' + minEl + ' 기운을 채우는 쪽으로 사람·장소·일을 고르면 흐름이 살아납니다.';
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
    if (s >= 1) return { key: 'good', label: '길', score: s };
    if (s <= -0.8) return { key: 'bad', label: '주의', score: s };
    return { key: 'mid', label: '중립', score: s };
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
    var body = '이 10년은 ' + item.ganH + item.jiH + '의 기운으로, 겉기운(천간)은 ' + ssShort(item.ganSS) +
      ', 바탕기운(지지)은 ' + ssShort(item.jiSS) + '인 구간입니다. ' + item.ganTheme + '. ' + item.jiTheme;
    if (curRel.length) {
      body += ' 이 10년의 바탕 글자 ' + item.jiH + '가 내 자리(일지) ' + core.dayPillar.jiH + josaS(core.dayPillar.jiH, '과', '와') + ' ' + curRel.join('·') +
        '이라, 삶의 형태(사는 곳·일하는 자리·관계)가 실제로 바뀌는 사건이 이 안에서 일어납니다.';
    } else {
      body += ' 이 10년의 바탕 글자가 내 자리와 직접 부딪히지 않아, 바깥 환경보다 내 선택으로 판이 갈리는 구간입니다.';
    }
    body += item.tone === 'good'
      ? ' 나에게 힘이 되는 기운(용신·희신)이 실린 10년이라 밀어붙인 일이 남습니다.'
      : item.tone === 'bad'
        ? ' 줄여야 할 기운(기신)이 실린 10년이라 확장보다 지키는 운영이 필요합니다.'
        : ' 특별히 힘이 되지도 걸리지도 않는, 준비한 만큼 나오는 담백한 구간입니다.';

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
      favPhrase = '겉기운과 바탕기운이 모두 나에게 힘이 되는 쪽(용신·희신)이라, 이 10년 안에서 가장 힘이 실리는 해입니다';
    } else if ((yFavGan === 'gi' || yFavGan === 'mid') && (yFavJi === 'gi' || yFavJi === 'mid') && (yFavGan === 'gi' || yFavJi === 'gi')) {
      favPhrase = '겉기운과 바탕기운에 줄여야 할 기운(기신)이 깔려, 해가 갈수록 무거워지니 지출과 약속을 줄이는 쪽이 이깁니다';
    } else {
      favPhrase = '겉기운과 바탕기운의 유불리가 엇갈려, 상반기와 하반기의 체감이 다릅니다';
    }

    var with2027 = '2027 정미년은 ' + item.label + ' 대운 안에서 겉기운 ' + ssShort(ySS) + '·바탕기운 ' + ssShort(yJiSS) +
      '의 해입니다. ' + favPhrase + '. ';
    if (relDY.length) {
      with2027 += '이 10년의 바탕 글자 ' + item.jiH + '와 2027년의 글자 ' + S.JI[yJi].h + '가 ' + relDY.join('·') +
        '이라, 이 10년의 큰 방향이 2027년에 한 번 크게 흔들리며 구체적인 사건으로 나타납니다. ';
    } else {
      with2027 += '10년의 바탕 글자와 2027년 글자가 직접 부딪히지 않아, 10년의 흐름 위에 2027년의 색이 얹히는 해입니다. ';
    }
    if (relDYD.length) {
      with2027 += '여기에 2027년의 글자 ' + S.JI[yJi].h + '가 내 자리(일지)와 ' + relDYD.join('·') +
        '이니, 관계·거처·소속의 변화가 실제로 생기는 해로 읽습니다.';
    } else {
      with2027 += '2027년의 글자가 내 자리와 직접 부딪히지 않아, 관계의 큰 틀은 유지되는 편입니다.';
    }

    var whoYear = S.GAN[core.yearPillar.gan].yang ? '양년' : '음년';
    var who = whoYear + (gender === 'm' ? ' 남성' : ' 여성');
    var dirText = (dn.forward ? '순행' : '역행');
    var dirReason = who + '이라 ' + (dn.forward ? '다음 절입일' : '이전 절입일') +
      '까지의 날짜를 3일=1년으로 나눠, 10년 운이 시작되는 나이(대운수)를 잡습니다.';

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
      head: item.label + ' 대운 — ' + item.ganTheme,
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
      var favSentence = favBank[out.length % favBank.length].replace('{el}', favEl);

      var monthNo = out.length + 1;
      var rxKind = gradeOf(score) >= 4 ? 'attack' : gradeOf(score) <= 2 ? 'defend' : 'mid';
      var toneTag = rxKind === 'attack' ? '미는 달' : rxKind === 'defend' ? '지키는 달' : '정리하는 달';
      var title = C.MONTH_HEAD[ss] + ' — ' + C.MONTH_TAIL[ssJi] + ' (' + toneTag + ')';
      if (usedTitles[title]) title = title + ' (' + monthNo + '월)';
      usedTitles[title] = true;

      var actMoney = C.MONTH_ACT.money[ss];
      if (fav === 'gi') actMoney += ' 이 달은 기신이 걸려 있으니 새 결제·새 투자는 만들지 마세요.';

      /* 생활 장면 + 날짜 처방 — 달력의 달과 절입일을 실제로 붙인다 */
      var scene = (C.MONTH_SCENE || [])[monthNo - 1] || '';
      var startDay = String(range || '').split('~')[0];
      var rxBank = (C.MONTH_RX || {})[rxKind] || [];
      rxCount[rxKind] = (rxCount[rxKind] || 0) + 1;
      var rx = rxBank.length
        ? rxBank[(rxCount[rxKind] - 1) % rxBank.length].replace('{start}', startDay)
        : '';
      /* 해 단위 STRENGTH_SS 문은 연간 총운에만 두고, 달에는 그 달의 결에 맞춘 한 줄만 */
      var stMonth = rxKind === 'attack' ? 'push' : rxKind === 'defend' ? 'hold' : 'tidy';
      var mHead = monthNo + '월은 ';
      var strengthSentence = st.label === '신강'
        ? (stMonth === 'push' ? mHead + '힘이 넘치는 사주라 기세를 그대로 밀어도 됩니다.'
          : stMonth === 'hold' ? mHead + '힘이 넘치는 사주일수록 눌러 지키는 쪽이 남습니다.'
            : mHead + '힘이 넘치는 사주라 기세를 한 곳에 모으면 남습니다.')
        : st.label === '신약'
          ? (stMonth === 'push' ? mHead + '힘의 바탕이 얇은 사주라 미는 자리를 하나로 줄이세요.'
            : stMonth === 'hold' ? mHead + '힘의 바탕이 얇은 사주라 회복에 힘을 쓰세요.'
              : mHead + '힘의 바탕이 얇은 사주라 하나를 끝내는 셈으로 잡으세요.')
          : (stMonth === 'push' ? mHead + '힘이 고른 사주라 밀어야 할 때입니다.'
            : stMonth === 'hold' ? mHead + '힘이 고르더라도 지키는 쪽을 먼저 두세요.'
              : mHead + '힘이 고른 사주라 무리도 무책도 필요 없습니다.');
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
      var relWord = q.label === '공격' ? '네 분기 중 흐름이 가장 좋은 구간입니다. '
        : q.label === '방어' ? '네 분기 중 가장 눌리는 구간입니다. '
          : '';
      q.body = relWord + t.body + ' 이 분기의 중심 기운은 ' + ssShort(q.dominant) + '이고, 가장 힘이 실리는 달은 ' +
        q.best.no + '월(' + q.best.label + '), 가장 눌리는 달은 ' + q.worst.no + '월(' + q.worst.label + ')입니다.';
      q.action = C.MONTH_ACT.money[q.dominant];
    });
    return arr;
  }

  /* ---------- 4대 재물 영역 (현금흐름·사업·계약·부동산) ---------- */

  /* 계약서에 반드시 넣어야 하는 안전장치 — 계약 유형별 */
  var DOC_SAFE = {
    gwan: '표준 계약서·승인 절차·해지 조항을 먼저 두고, 구두 합의는 그 자리에서 문자로 남기세요.',
    in: '등기부·권리관계·보증 조항을 계약 전에 직접 읽고, 검토 기한을 정해 그날 결론을 내세요.',
    jae: '선금·중도금·잔금과 지연이자, 검수 기준을 숫자로 못 박으세요.',
    bi: '지분·의결권·역할·출구(매도) 조건을 계약 첫 장에 적으세요.',
    sik: '결과물 단위 대금, 검수 기준, 청구일을 계약서에 넣으세요.'
  };

  function monthNames(arr, max) {
    return arr.slice(0, max || 3).map(function (m) { return m.no + '월(' + m.label + ')'; }).join('·');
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

    var lead = '이 사주에서 채워 주면 좋은 기운(용신)은 ' + fsEl + '(' + S.ELEMENT_HAN[fsEl] + ')' +
      (n === 0
        ? ' — 여덟 글자에 하나도 없어 그 자리가 비어 있습니다.'
        : ' — ' + n + '개로 얇게 자리하고 있습니다.') +
      ' 집·사무실도 이 기운이 들어오는 쪽으로 잡아야 일이 덜 막히고 돈이 덜 새어 나갑니다. ' +
      FS.howto + ' 맨 아래 지역 줄에서 사는 권역을 찾으면 그 방위를 실제 동네로 옮긴 답이 됩니다.' +
      ' (가장 적게 든 오행과 용신은 다를 수 있습니다.)';

    var avoid = f.avoid;
    if (gf && giEl !== fsEl) {
      avoid += ' 반대로 ' + giEl + ' 기운이 넘치는 집도 부담이 됩니다 — ' + gf.giAvoid + '.';
    }

    return {
      title: '나에게 맞는 부동산 방위·입지 (오행 풍수)',
      el: fsEl, giEl: giEl,
      lead: lead,
      rows: [
        { k: '기본 원칙', v: FS.basanimsu },
        { k: '방위', v: f.dir },
        { k: '입지·지형', v: f.place },
        { k: '피할 곳', v: avoid },
        { k: '지역 콕 찝기', v: areaText(f.area), zones: f.area }
      ],
      note: '사주·풍수 기준의 입지 궁합입니다. 실제 매수는 등기·시세·현금흐름을 함께 확인하세요.'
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
    var spouseKind = gender === 'm' ? '재성' : '관성';
    var spouseWho = gender === 'm' ? '아내' : '남편';
    var spouseCount = spouseStars.reduce(function (a, s) { return a + (ssMap[s] || 0); }, 0);
    var dayJiSS = core.pillarName.day.sipsungJi;
    var dayJiH = core.pillarName.day.jiH;
    var yRel = S.relation(core.dayJi, 7);
    var spouseMonths = months.filter(function (m) {
      return spouseStars.indexOf(m.ganSS) >= 0 || spouseStars.indexOf(m.jiSS) >= 0;
    });
    var spouseMonthText = spouseMonths.length ? monthNames(spouseMonths, 4) : '뚜렷한 달이 없음';

    /* 배우자성이 앉은 자리 */
    var spouseSpots = [];
    [['year', '년주'], ['month', '월주'], ['day', '일주'], ['hour', '시주']].forEach(function (pair) {
      var pl = core.pillarName[pair[0]];
      if (!pl) return;
      if (spouseStars.indexOf(pl.sipsungGan) >= 0) spouseSpots.push(pair[1] + ' 겉글자(' + pl.sipsungGan + ')');
      if (spouseStars.indexOf(pl.sipsungJi) >= 0) spouseSpots.push(pair[1] + ' 아래글자(' + pl.sipsungJi + ')');
    });
    var dayHidden = S.janganSipsung(core.dayGan, core.dayJi);
    var hiddenSpouse = dayHidden.filter(function (h) { return spouseStars.indexOf(h.ss) >= 0; })[0];

    /* 배우자성 상태 — 정/편/양쪽/여럿/없음 */
    var jeongStar = spouseStars[0], pyeonStar = spouseStars[1];
    var starStateKey = spouseCount === 0 ? 'none'
      : spouseCount >= 3 ? 'many'
        : (ssMap[jeongStar] > 0 && ssMap[pyeonStar] > 0) ? 'both'
          : ssMap[jeongStar] > 0 ? 'jeong' : 'pyeon';
    var LD = C.LOVE_DETAIL || {};
    var starStateText = (LD.starState || {})[starStateKey] || '';
    var partnerTypeText = (LD.partnerType || {})[dayJiSS] || '';
    var cautionText = (LD.caution || {})[dayJiSS] || '';
    var meetingPlaceText = (LD.meetingPlace || {})[dayJiSS] || '';

    /* ---- ⑤ 배우자·인연 돈복 (양도사) ---- */
    var spouseHead = spouseCount === 0
      ? '배우자성(' + spouseKind + ')이 겉으로 없는 구조 — 인연은 운이 들어올 때 돈과 함께 온다'
      : '배우자궁 ' + dayJiH + '에 ' + dayJiSS + ' · 배우자성 ' + spouseCount + '개 — 인연이 돈의 통로가 되는 자리';
    var spouseBody = '내 자리(일지) ' + dayJiH + '는 배우자가 앉는 궁으로, 그 기운은 ' + dayJiSS + '입니다. ' +
      C.SPOUSE_PALACE[dayJiSS] + ' ' +
      (spouseCount === 0
        ? '여덟 글자에 ' + spouseWho + '의 기운(' + spouseKind + ')이 겉으로 드러나 있지 않아, 인연은 평소보다 운이 들어오는 해와 달에 몰립니다. 그때 만난 사람과의 돈 약속은 특히 서면으로 남기세요.'
        : spouseWho + '의 기운(' + spouseKind + ')이 ' + spouseCount + '개, ' + spouseSpots.join(' · ') + '에 앉아 있습니다. ' +
          (spouseSpots.some(function (s) { return s.indexOf('일주') >= 0; })
            ? '배우자궁 안에 직접 들어와 있어 결혼·동거가 생활과 자산의 형태를 실제로 바꿉니다.'
            : '배우자궁 밖에 있어, 인연은 일과 사회생활을 통해 들어오는 쪽이 자연스럽습니다.')) +
      (hiddenSpouse
        ? ' 배우자궁 속에도 ' + hiddenSpouse.ss + '이 숨어 있어, 겉으로 보이는 관계보다 안쪽의 실제 동력이 인연을 움직입니다.'
        : '') +
      ' 2027 정미년은 겉기운 ' + ySS + '·바탕기운 ' + yJiSS + '의 해로, ' +
      (spouseStars.indexOf(ySS) >= 0 || spouseStars.indexOf(yJiSS) >= 0
        ? spouseWho + '의 기운이 직접 들어오는 해입니다. 인연의 결정이 곧 돈의 결정이 되니, 결혼·동거·공동명의는 조건을 숫자로 확인한 뒤 정하세요.'
        : '배우자성이 직접 들어오지는 않지만, 내 자리와 ' + (yRel.length ? yRel.join('·') + '으로 얽혀' : '직접 부딪히지 않아') +
          ' 관계의 형태가 ' + (yRel.indexOf('충') >= 0 ? '실제로 바뀌기 쉬운 해입니다. 이사·동거·별거 같은 결정은 방어 구간을 피해 잡으세요.' : '크게 흔들리지 않는 해입니다.')) ;
    var spouse = {
      key: 'spouse', title: '배우자·인연 돈복', mark: '緣', who: 'yang', group: 'money',
      head: spouseHead,
      body: spouseBody,
      line: '돈복은 혼자 버는 것만이 아니란다. 잘 만나면 배우자 자리가 곧 돈 문이 돼.',
      bullets: [
        { k: '배우자궁', v: '일지 ' + dayJiH + ' · ' + dayJiSS + ' — ' + C.SPOUSE_PALACE[dayJiSS].split('. ')[0] + '.' },
        { k: '인연이 돈 되는 방식', v: spouseCount === 0
          ? '운이 들어오는 해·달에 인연과 돈이 함께 움직입니다. 그때의 공동 지출·명의 결정은 서면으로 남기세요.'
          : spouseWho + '의 기운이 ' + spouseSpots.join(' · ') + '에 있어, 그 자리에서 만난 인연이 자산으로 이어지기 쉽습니다.' },
        { k: '2027 인연·재물 타이밍', v: spouseMonths.length
          ? spouseMonthText + '에 ' + spouseWho + '의 기운이 들어옵니다. 관계의 큰 결정과 공동 돈 약속은 이 달에 조건을 확인하고 정하세요.'
          : '2027년에는 배우자성이 들어오는 달이 뚜렷하지 않습니다. 관계의 큰 결정은 공격 구간에, 공동 지출은 방어 구간을 피해 잡으세요.' },
        { k: '함께 지킬 규칙', v: '공동 통장과 개인 통장을 나누고, 명의·대출·보증은 관계가 좋을 때일수록 문서로 남기세요. 돈복은 그 규칙 위에서 오래갑니다.' }
      ]
    };
    if (starStateText) spouse.body += ' ' + starStateText;

    /* ---- ⑥ 건강이 돈이다 (양도사) ---- */
    var weakEls = ELS.filter(function (e) { return counts[e] === 0; });
    var strongEls = ELS.filter(function (e) { return counts[e] >= 3; });
    var weakestEl = weakEls[0] || ELS.slice().sort(function (a, b) { return counts[a] - counts[b]; })[0];
    var overEl = strongEls[0] || null;
    var defendText = defend.length ? monthNames(defend, 4) : '큰 방어 달이 없음';
    var healthMoneyHead = weakEls.length
      ? weakEls.join('·') + ' 기운이 비어 ' + C.HEALTH_EL[weakestEl].organ.split('·')[0] + ' 쪽이 약한 구조 — 아프면 돈이 먼저 샌다'
      : '오행이 고르게 섞인 구조 — 몸을 지키면 돈이 새지 않는다';
    var healthMoneyBody = '돈복은 버는 힘만이 아니라, 아파서 잃지 않는 힘까지입니다. ' +
      (weakEls.length
        ? '여덟 글자에 ' + weakEls.join('·') + ' 기운이 없어, 전통 해석으로는 ' + C.HEALTH_EL[weakestEl].organ + ' 쪽이 약한 자리로 봅니다. ' + C.HEALTH_EL[weakestEl].weak + ' '
        : '다섯 기운이 크게 비지 않아 몸의 바탕은 무난한 편입니다. 가장 얇은 ' + weakestEl + ' 기운(' + counts[weakestEl] + '개) 쪽인 ' + C.HEALTH_EL[weakestEl].organ + '을 먼저 챙기세요. ') +
      (overEl
        ? '반대로 ' + overEl + ' 기운이 ' + counts[overEl] + '개로 넘쳐, ' + C.HEALTH_EL[overEl].over + ' '
        : '') +
      '이 구조에서 돈이 새는 방식은 병원비 그 자체보다, 몸이 무너져 일을 멈추는 기간과 그때의 고정비입니다. ' +
      '2027년 방어 구간인 ' + defendText + '에는 무리한 일정과 큰 결제를 함께 피하고, 건강검진과 보험 점검을 그 전에 마쳐 두세요. ' +
      '이 해석은 전통 오행-몸 대응에 따른 예방 관점이며, 의학적 진단이 아닙니다. 증상이 있으면 병원 진료가 먼저입니다.';
    var healthMoney = {
      key: 'healthmoney', title: '건강이 돈이다', mark: '健', who: 'yang', group: 'money',
      head: healthMoneyHead,
      body: healthMoneyBody,
      line: '몸이 무너지면 복주머니부터 새는 법이란다. 건강도 돈복의 일부야.',
      bullets: [
        { k: '약한 자리', v: weakestEl + ' 기운(' + counts[weakestEl] + '개) — ' + C.HEALTH_EL[weakestEl].organ + '. ' + C.HEALTH_EL[weakestEl].weak },
        { k: '돈으로 새는 패턴', v: '의료비보다 일 중단 기간의 고정비가 큽니다. 비상금은 최소 3개월 고정비만큼 따로 묶어 두세요.' },
        { k: '방어할 달', v: defend.length
          ? defendText + ' — 무리한 일정·큰 결제를 피하고, 검진과 보험 점검은 그 전에 마치세요.'
          : '2027년에 큰 방어 달은 없습니다. 그래도 분기마다 한 번은 몸과 장부를 함께 점검하세요.' },
        { k: '몸 처방', v: C.HEALTH_EL[weakestEl].routine + '.' }
      ]
    };

    /* ---- ⑦ 연애·결혼운 2027 (냥도사) ---- */
    var dohwa = hasSinsal('도화살'), hongyeom = hasSinsal('홍염살');
    var loveMonths = months.filter(function (m) {
      return spouseStars.indexOf(m.ganSS) >= 0 || spouseStars.indexOf(m.jiSS) >= 0 || m.rel.indexOf('합') >= 0;
    });
    var loveHead = (dohwa && hongyeom) ? '도화·홍염이 둘 다 있는 구조 — 인연이 자연스럽게 모이는 해'
      : dohwa ? '도화가 있는 구조 — 사람을 끄는 힘이 나오는 해'
        : hongyeom ? '홍염이 있는 구조 — 다가오는 사람을 고르는 눈이 결과를 가르는 해'
          : spouseCount === 0 ? '인연의 기운이 겉으로 얇은 구조 — 2027년은 기다림보다 자리 만들기가 먼저'
            : '2027년은 관계의 형태가 분명히 움직이는 해 — 상대 보는 눈이 결과를 가릅니다';
    var charmKey = (dohwa && hongyeom) ? 'both' : dohwa ? 'dohwa' : hongyeom ? 'hongyeom' : 'none';
    var charmText = (LD.charm || {})[charmKey] || '';
    var loveBody = C.LIFE_TEXT.loveYear[ySS] + ' ' +
      (charmText ? charmText + ' ' : '') +
      '2027년 미(未) 글자는 내 자리와 ' + (yRel.length ? yRel.join('·') + '으로 얽혀, 관계의 형태가 실제로 움직이기 쉬운 해입니다.' : '직접 부딪히지 않아, 관계의 큰 틀은 유지되는 해입니다.');
    var love = {
      key: 'love', title: '연애·결혼운 2027', mark: '愛', who: 'nyang', group: 'life',
      head: loveHead,
      body: loveBody,
      line: '연애운은 내가 봐줄게. 근데 현실은, 타이밍보다 상대 보는 눈이야.',
      bullets: [
        { k: '2027 만남 타이밍', v: loveMonths.length
          ? monthNames(loveMonths, 4) + '에 인연의 기운이 닿습니다. 약속과 모임을 이 달에 몰아 두세요.'
          : '2027년에 인연이 몰리는 달은 뚜렷하지 않습니다. 일과 취미의 자리를 꾸준히 지키는 쪽이 빠릅니다.' },
        { k: '관계에서 지킬 것', v: yRel.indexOf('충') >= 0
          ? '내 자리가 충을 맞는 해라 관계의 형태가 바뀌기 쉽습니다. 감정이 오른 날의 결정은 미루세요.'
          : '큰 결정은 공격 구간에, 다툼이 오른 날의 약속은 방어 구간을 피해 잡으세요.' },
        { k: '맞는 상대 유형', v: partnerTypeText },
        { k: '만남의 자리', v: meetingPlaceText + (loveMonths.length
          ? ' 특히 ' + monthNames(loveMonths, 4) + '에 그 자리를 만들어 두세요.'
          : ' 2027년에는 그 자리를 꾸준히 지키는 쪽이 빠릅니다.') },
        { k: '주의할 패턴', v: cautionText }
      ]
    };

    /* ---- ⑧ 건강운 2027 (냥도사) ---- */
    var giEl = ys.giEl;
    var seasons = ELS.map(function (e) {
      var s = C.SEASON_EL[e];
      var v = s.v;
      if (counts[e] === 0) v += ' 이 사주는 ' + e + ' 기운이 비어 이 계절을 특히 조심하세요.';
      else if (counts[e] >= 3) v += ' 이 사주는 ' + e + ' 기운이 ' + counts[e] + '개로 넘쳐 이 계절에 과해지기 쉽습니다.';
      else if (e === giEl) v += ' 줄여야 할 기운(기신)의 계절이라 무리한 일정을 피하세요.';
      return { q: s.q, v: v };
    });
    var healthHead = st.label === '신약'
      ? '힘의 바탕이 얇은 구조 — 2027년은 회복을 일정에 넣어야 버틴다'
      : st.label === '신강'
        ? '힘이 넘치는 구조 — 2027년은 과로와 긴장이 몸으로 쌓이기 쉽다'
        : '균형 잡힌 구조 — 2027년은 계절 리듬만 지키면 무난하다';
    var healthBody = '몸의 바탕은 ' + st.label + ' 구조입니다. ' +
      (weakEls.length
        ? weakEls.join('·') + ' 기운이 비어 ' + C.HEALTH_EL[weakestEl].organ + ' 쪽을 먼저 챙겨야 하고, '
        : '다섯 기운이 크게 비지 않아 바탕은 무난하고, ') +
      (overEl ? overEl + ' 기운이 ' + counts[overEl] + '개로 넘치는 쪽이 과해지기 쉽습니다. ' : '넘치는 기운도 없어 계절 리듬이 핵심입니다. ') +
      '줄여야 할 기운(기신)은 ' + giEl + josaS(giEl, '이라', '라') + ', ' + C.SEASON_EL[giEl].q.split(' · ')[0] + '에 무리한 일정을 몰지 않는 것이 2027년 건강의 핵심입니다.';
    var health = {
      key: 'health', title: '건강운 2027', mark: '命', who: 'nyang', group: 'life',
      head: healthHead,
      body: healthBody,
      line: '건강운은 솔직하게 말할게. 아프면 돈이고 뭐고 없어.',
      bullets: [
        { k: '몸의 바탕', v: st.label + ' · 약한 쪽은 ' + weakestEl + ' 기운(' + C.HEALTH_EL[weakestEl].organ + ')' + (overEl ? ', 넘치는 쪽은 ' + overEl + ' 기운' : '') + '.' },
        { k: '2027 주의 계절', v: C.SEASON_EL[giEl].q + ' — ' + C.SEASON_EL[giEl].v }
      ],
      seasons: seasons
    };

    /* ---- ⑨ 직장·명예·인간관계운 (냥도사) ---- */
    var jeongGwan = ssMap['정관'] || 0, pyeonGwan = ssMap['편관'] || 0;
    var careerKey = (jeongGwan > 0 && pyeonGwan > 0) ? 'both' : jeongGwan > 0 ? 'jeong' : pyeonGwan > 0 ? 'pyeon' : 'none';
    var careerMonths = months.filter(function (m) { return m.ganSS === '정관' || m.ganSS === '편관'; });
    var careerHead = '관성 ' + g.gwan + '개 · 비겁 ' + g.bi + '개 · 인성 ' + g.in + '개 — ' +
      (careerKey === 'none' ? '자기 방식으로 서는 자리' : careerKey === 'jeong' ? '평판이 곧 자리가 되는 구조' : careerKey === 'pyeon' ? '압박을 실력으로 바꾸는 구조' : '자리와 압박이 함께 오는 구조');
    var careerBody = C.LIFE_TEXT.careerGwan[careerKey] + ' ' +
      (g.bi >= 3
        ? '같은 편(비겁)이 ' + g.bi + '개로 많아 동료·경쟁자가 늘 함께합니다. 협업은 역할과 몫을 먼저 정해야 관계가 오래갑니다. '
        : g.bi === 0
          ? '같은 편(비겁)이 얇아 혼자 일하는 쪽이 편하지만, 결정적인 순간에 기댈 동료를 일부러 만들어 두어야 합니다. '
          : '같은 편(비겁)이 ' + g.bi + '개로 무난해, 동료와의 거리 조절이 관계의 핵심입니다. ') +
      (hasSinsal('천을귀인')
        ? '천을귀인이 있어 막힌 자리에서 사람이 길을 엽니다. 도움을 청하는 것을 미루지 마세요. '
        : '귀인의 별은 원국에 없어, 사람 복은 평소의 신뢰를 쌓아 스스로 만드는 쪽입니다. ') +
      '2027년은 겉기운 ' + ySS + '의 해로, ' +
      (ySS === '정관' || ySS === '편관'
        ? '직책·평가·공식 절차가 직접 움직이는 해입니다. 이름이 걸린 일에 힘을 쓰세요.'
        : ySS === '상관'
          ? '표현이 강해져 윗사람과 부딪히기 쉬운 해입니다. 같은 말을 문서로 다듬어 내는 것이 명예를 지킵니다.'
          : '자리의 큰 틀은 유지되며, 실력과 평판을 쌓는 쪽이 다음 자리를 만듭니다.');
    var career = {
      key: 'career', title: '직장·명예·인간관계운', mark: '職', who: 'nyang', group: 'life',
      head: careerHead,
      body: careerBody,
      line: '직장운도 현실로 말할게. 평판은 하루에 안 쌓여.',
      bullets: [
        { k: '자리의 결', v: C.LIFE_TEXT.careerGwan[careerKey] },
        { k: '사람 관계', v: g.bi >= 3
          ? '동료·경쟁자가 많은 구조라 역할과 몫을 먼저 정하세요. 그게 관계를 지키는 법입니다.'
          : hasSinsal('천을귀인')
            ? '천을귀인이 있어 사람으로 길이 열립니다. 도움을 청하고, 받은 도움은 기록해 갚으세요.'
            : '사람 복은 평소 신뢰로 만드는 구조입니다. 약속을 지키는 기록이 곧 평판입니다.' },
        { k: '2027 직장 타이밍', v: careerMonths.length
          ? monthNames(careerMonths, 4) + '에 책임의 기운이 들어옵니다. 평가·계약·직책 논의는 이 달에 맞추세요.'
          : '2027년에 책임의 기운이 몰리는 달은 없습니다. 실력을 쌓아 다음 해 자리로 연결하세요.' }
      ]
    };

    /* ---- ⑩ 학업·자격·이동운 (냥도사) ---- */
    var jeongIn = ssMap['정인'] || 0, pyeonIn = ssMap['편인'] || 0;
    var studyKey = g.in >= 3 ? 'many' : (jeongIn > 0 && pyeonIn > 0) ? 'both' : jeongIn > 0 ? 'jeong' : pyeonIn > 0 ? 'pyeon' : 'none';
    var studyMonths = months.filter(function (m) { return m.ganSS === '정인' || m.ganSS === '편인'; });
    var yeokma = hasSinsal('역마살');
    var studyHead = '인성 ' + g.in + '개 · 식상 ' + g.sik + '개' + (yeokma ? ' · 역마살' : '') + ' — ' +
      (studyKey === 'none' ? '몸으로 익히는 쪽이 빠른 구조' : studyKey === 'many' ? '배움은 넘치고 실행이 과제인 구조' : '배움이 몸값이 되는 구조');
    var studyBody = C.LIFE_TEXT.studyIn[studyKey] + ' ' +
      (hasSinsal('문창귀인') || hasSinsal('학당귀인')
        ? '글과 배움의 귀인이 있어 시험·문서·콘텐츠에서 성과가 나기 쉬운 자리입니다. '
        : '') +
      (yeokma
        ? '역마살이 있어 한곳에 머물기보다 움직일 때 기회가 열립니다. 출장·이사·이직의 움직임이 2027년에도 실제 사건으로 나타나기 쉬우니, 이동 계획은 방어 구간을 피해 잡으세요.'
        : '역마의 별은 없어, 잦은 이동보다 한자리를 깊게 파는 쪽이 성과로 이어집니다. 이동이 필요하면 공격 구간에 맞추세요.') +
      ' 2027년은 겉기운 ' + ySS + '의 해로, ' +
      (ySS === '정인' || ySS === '편인'
        ? '배움과 자격이 직접 힘을 받는 해입니다. 시험·교육·자격 취득을 이 해에 몰아 두세요.'
        : '배움보다 배운 것을 쓰는 해입니다. 새 자격을 늘리기보다 가진 자격을 자리와 돈으로 바꾸세요.');
    var study = {
      key: 'study', title: '학업·자격·이동운', mark: '學', who: 'nyang', group: 'life',
      head: studyHead,
      body: studyBody,
      line: '공부운은 이래. 자격은 따는 것보다 쓰는 게 어려워.',
      bullets: [
        { k: '배우는 결', v: C.LIFE_TEXT.studyIn[studyKey] },
        { k: '자격 타이밍', v: studyMonths.length
          ? monthNames(studyMonths, 4) + '에 배움의 기운이 들어옵니다. 시험·교육·자격 일정은 이 달에 맞추세요.'
          : '2027년에 배움의 기운이 몰리는 달은 없습니다. 단기 집중 과정으로 필요한 것만 따세요.' },
        { k: '이동운', v: yeokma
          ? '역마살이 있어 움직일 때 기회가 열립니다. 이사·이직·출장은 방어 구간을 피해 잡으세요.'
          : '한자리를 깊게 파는 쪽이 맞습니다. 이동이 필요하면 공격 구간에 맞추세요.' }
      ]
    };

    return [spouse, healthMoney, love, health, career, study];
  }

  function buildDomains(core, st, ys, months, daeun, ySS, yJiSS) {
    var g = st.groups, el = st.el, counts = core.counts;
    var DT = C.DOMAIN_TEXT;
    var yGanEl = S.GAN[3].el, yJiEl = S.JI[7].el;
    var yFavGan = favorOf(yGanEl, ys), yFavJi = favorOf(yJiEl, ys);
    var favWord = function (f) { return f === 'yong' ? '용신' : f === 'hui' ? '희신' : f === 'gi' ? '기신' : '중립'; };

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
    var attackText = attack.length ? monthNames(attack, 4) : '뚜렷한 공격 달이 없음';
    var defendText = defend.length ? monthNames(defend, 4) : '큰 방어 달이 없음';

    /* ---- ① 현금흐름 · 투자 ---- */
    var cashMethod = (g.sik > 0 && g.sik >= g.jae) ? 'sik' : g.jae > 0 ? 'jae' : g.gwan >= 2 ? 'gwan' : 'bi';
    var leakKey = g.bi >= 2 ? 'bi' : g.jae >= 3 ? 'jae' : g.in >= 2 ? 'in' : g.sik >= 3 ? 'sik' : g.gwan >= 3 ? 'gwan' : 'none';
    var leak = C.LEAK_FIX[leakKey];

    var cashHead, cashBody;
    if (g.jae === 0) {
      cashHead = '돈의 기운(재성)이 겉으로 없는 구조 — 현금 통로를 직접 설계해야 합니다';
      cashBody = '여덟 글자에 돈과 결과를 만드는 기운(재성, ' + el.jae + ')이 겉으로 드러나 있지 않습니다. 돈이 없다는 뜻이 아니라, 돈이 저절로 굴러오는 구조가 아니라는 뜻입니다. ' +
        DT.cashflow.method[cashMethod] + ' 남이 만든 판에 얹혀 가는 방식은 오래 못 갑니다.';
    } else if (g.jae >= 3) {
      cashHead = '돈의 기운(재성) ' + g.jae + '개 — 매출은 크지만 새는 구멍도 큰 구조';
      cashBody = '돈과 결과를 만드는 기운이 많아 매출의 흐름 자체는 활발합니다. 다만 새는 구멍도 그만큼 커서, 벌어도 남지 않는 패턴이 생기기 쉽습니다. ' +
        '2027년은 통제 장치(고정 저축·지출 상한·동업 서면화)를 먼저 만들고 움직여야 현금이 남습니다.';
    } else {
      cashHead = '돈의 기운(재성) ' + g.jae + '개 — 성실하게 쌓는 표준형 현금 구조';
      cashBody = '돈과 결과를 만드는 기운이 균형 있게 자리하고 있습니다. 큰 한 방보다 반복되는 수입과 정산을 설계할 때 가장 크게 남는 구조입니다. ' +
        (attack.length
          ? '2027년에는 ' + monthNames(attack, 4) + '에 현금이 움직이므로, 그 달에 계약·단가·판매를 몰아넣는 방식이 효율적입니다.'
          : '2027년에는 현금이 크게 힘을 받는 달이 없으니, 단가와 조건을 다듬어 두었다가 이듬해에 쓰는 편이 낫습니다.');
    }

    var cash2027;
    if (ySS === '편인' || ySS === '정인') {
      cash2027 = '2027년은 문서·권리·자산의 기운(인성·' + ySS + ')이 들어오는 해입니다. 현금을 굴리기보다 등기·권리·자격·장비에 쓰는 돈이 자산으로 남습니다. 이 기운은 현금 회전이 느리니, 고정비를 낮추고 힘이 실리는 달에만 결제·투자를 몰아넣으세요.';
    } else if (ySS === '비견' || ySS === '겁재') {
      cash2027 = '2027년은 나와 같은 편의 기운(비겁·' + ySS + ')이 들어오는 해입니다. 내 몫을 직접 챙기는 쪽이 유리하지만, 사람과 돈이 함께 나뉘기 쉽습니다. 동업·보증·공동구매는 서면으로 남기고, 현금 잔고를 먼저 확인한 뒤 움직이세요.';
    } else if (ySS === '식신' || ySS === '상관') {
      cash2027 = '2027년은 재능을 꺼내 파는 기운(식상·' + ySS + ')이 들어오는 해입니다. 가진 재능을 상품으로 바꿔 파는 쪽이 가장 크게 남습니다. 만들기만 하고 팔지 않으면 성과가 흩어지니, 판매·정산까지 한 세트로 묶으세요.';
    } else if (ySS === '편재' || ySS === '정재') {
      cash2027 = '2027년은 돈의 기운(재성·' + ySS + ')이 직접 들어오는 해입니다. 기회가 넓게 오지만 관리하지 않으면 그대로 빠져나갑니다. 들어온 돈의 일정 비율을 자동이체로 묶는 규칙 하나만 정해두면 남는 장사가 됩니다.';
    } else {
      cash2027 = '2027년은 책임의 기운(관성·' + ySS + ')이 들어오는 해입니다. 법인·계약·평판이 곧 현금이 되는 구조라, 이름이 걸린 일에 힘을 쓰면 그대로 수익이 됩니다. 규칙과 절차를 지킬수록 빨리 갑니다.';
    }
    cash2027 += ' 2027년의 기운은 ' + favWord(yFavGan) + '·' + favWord(yFavJi) + '에 걸려 있어, ' +
      (yFavGan === 'gi' || yFavJi === 'gi'
        ? '들어오는 돈보다 나가는 돈을 먼저 막는 쪽이 이깁니다.'
        : '들어오는 흐름을 받아내기 좋은 편입니다.');

    var cashflow = {
      key: 'cashflow', title: '현금흐름 · 투자', mark: '錢', who: 'yang', group: 'money',
      line: '돈이 들어오는 문부터 보여줄게. 복주머니는 채우는 것만큼 지키는 게 중요하단다.',
      head: cashHead,
      body: cashBody,
      bullets: [
        { k: '벌이 구조', v: DT.cashflow.method[cashMethod] },
        { k: '새는 구멍', v: leak.leak },
        { k: '현금 규칙', v: leak.cash },
        { k: '2027 투자', v: cash2027 }
      ],
      attack: attack, defend: defend, best: best
    };

    /* ---- ② 사업 · 수익모델 ---- */
    var modelKey = (g.sik >= 1 && g.sik >= g.jae) ? 'sik'
      : g.jae >= 2 ? 'jae'
        : g.gwan >= 2 ? 'gwan'
          : g.in >= 2 ? 'in' : 'bi';
    var bizSub = {
      sik: '만든 것을 파는 구조', jae: '거래를 직접 쥐는 구조', gwan: '제도 안에서 자리를 잡는 구조',
      in: '전문성과 권리로 버는 구조', bi: '내 이름을 거는 구조'
    }[modelKey];

    var bizBody = DT.business.model[modelKey] + ' ' +
      '이 사주에는 표현(식상) ' + g.sik + ' · 돈(재성) ' + g.jae + ' · 책임(관성) ' + g.gwan + ' · 배움(인성) ' + g.in + ' · 같은 편(비겁) ' + g.bi + '이 있습니다. ' +
      (g.sik >= 1 && g.jae >= 1
        ? '만드는 힘과 파는 통로가 함께 있어 상품화에 유리합니다. '
        : '만들기와 판매 중 한쪽이 비어 있으니, 부족한 쪽을 사람이나 계약으로 먼저 채워야 합니다. ') +
      (g.gwan === 0
        ? '법인·계약·자격 같은 제도가 얇아, 규모가 커질수록 서류와 절차를 대신 챙겨 줄 사람이 필요합니다.'
        : '제도의 기운이 있어 계약과 자격을 갖출수록 신뢰가 곧 영업이 됩니다.');

    var biz2027;
    if (ySS === '식신' || ySS === '상관') {
      biz2027 = '2027년은 내가 만든 것이 시장에 나가는 해입니다. 상품 목록·가격표·판매 페이지를 이 해에 완성해 두면, 다음 해 매출의 바탕이 됩니다.';
    } else if (ySS === '편재' || ySS === '정재') {
      biz2027 = '2027년은 거래와 단가가 직접 움직이는 해입니다. 새 사업을 벌이기보다 기존 거래처의 단가·물량을 올리는 쪽이 빠르게 남습니다.';
    } else if (ySS === '정관' || ySS === '편관') {
      biz2027 = '2027년은 법인·계약·자격이 힘을 받는 해입니다. 계약서와 약관을 정비하고, 공식 절차를 통과시키는 데 힘을 쓰면 그대로 수익이 됩니다.';
    } else if (ySS === '정인' || ySS === '편인') {
      biz2027 = '2027년은 전문성과 권리가 힘을 받는 해입니다. 새 판을 벌이기보다 한 우물을 깊게 파서 몸값을 올리는 포지셔닝이 맞습니다. 다만 검토가 길어지면 기회를 놓치니 기한을 두세요.';
    } else {
      biz2027 = '2027년은 내 이름을 걸고 판을 짜는 해입니다. 단독 계약이 유리하지만, 동업 제안은 지분·역할을 문서로 남긴 뒤 답하세요.';
    }

    var business = {
      key: 'business', title: '사업 · 수익모델', mark: '業', who: 'yang', group: 'money',
      line: '네 사주에 맞는 벌이 방식이 따로 있어. 남의 방식 따라 하면 복이 새는 법이야.',
      head: C.MONEY_NAMES.model[modelKey] + ' — ' + bizSub,
      body: bizBody,
      bullets: [
        { k: '수익모델', v: DT.business.model[modelKey] },
        { k: '팔 것', v: DT.business.scope[modelKey] },
        { k: '2027 사업', v: biz2027 }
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
      (relKey === 'none' ? '2027년 계약은 큰 틀 유지' : '2027년에 ' + yRel.join('·') + '이 걸린 자리');

    var contractBody = DT.contract.style[contractKey] + ' ' + DT.contract.risk[contractKey] + ' ' + C.CONTRACT_REL[relKey];

    var contractTiming = relKey === '충' || relKey === '형' || relKey === '파' || relKey === '해'
      ? '큰 계약은 ' + attackText + '에 서명하고, ' + defendText + '에는 조건 변경·명의 이동을 미루세요.'
      : '계약은 ' + attackText + '에 서명하고, ' + defendText + '에는 기존 계약을 점검하는 쪽이 안전합니다.';

    var contract = {
      key: 'contract', title: '계약 · 문서 · 리스크', mark: '契', who: 'yang', group: 'money',
      line: '도장 찍는 날도 복이 갈린단다. 서명 전에 이 자리부터 봐.',
      head: contractHead,
      body: contractBody,
      bullets: [
        { k: '계약 방식', v: DT.contract.style[contractKey] },
        { k: '문서 안전장치', v: DOC_SAFE[contractKey] },
        { k: '2027 계약 타이밍', v: contractTiming },
        { k: '반복되는 약점', v: DT.contract.risk[contractKey] }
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
      assetYear = '2027년 미(未)토까지 겹쳐 부동산·토 자산의 기운이 강해집니다. 취득 타이밍은 좋지만 고정비·보유세·유지비도 함께 커지니, 매수 전 3년치 현금흐름을 숫자로 계산하세요.';
    } else if (toCount === 0) {
      assetYear = '토 기운이 얇아 부동산은 직접 보유보다 권리·현금흐름을 확인하는 쪽이 안전합니다. 큰 매수보다 임차·지분·소액 투자로 시작해 감각을 쌓으세요.';
    } else {
      assetYear = '토 기운이 무난해 부동산은 서두르지 않아도 됩니다. ' + attackText + '에 매물을 보고, ' + defendText + '에는 계약을 미루는 편이 안전합니다.';
    }

    var assetHead = C.MONEY_NAMES.asset[assetKey] + ' — 토 기운 ' + toCount + '개 · 인성 ' + g.in + ' · 재성 ' + g.jae;
    var assetBody = DT.assets.path[assetKey] + ' ' +
      (g.in > 0
        ? '문서·권리의 기운(인성)이 ' + g.in + '개 있어 등기·권리관계를 직접 읽는 힘이 있습니다. '
        : '문서·권리의 기운(인성)이 얇아, 등기·권리관계는 전문가(법무사·세무사)와 함께 확인해야 합니다. ') +
      assetYear;

    var assets = {
      key: 'assets', title: '부동산 · 자산 증식', mark: '宅', who: 'yang', group: 'money',
      line: '집과 자산은 방위부터란다. 네 기운이 채워지는 쪽에 앉아야 돈이 덜 새.',
      head: assetHead,
      body: assetBody,
      bullets: [
        { k: '맞는 자산', v: DT.assets.path[assetKey] },
        { k: '부동산 타이밍', v: assetYear },
        { k: '명의·권리 체크', v: DT.assets.check[assetKey] }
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
      lead: '이 사주에서 돈이 새는 자리와, 계약이 반복해서 꼬이는 패턴을 먼저 짚었습니다. 아래 네 줄은 오늘부터 그대로 적용할 수 있는 현실 보완 규칙입니다.',
      leaks: leaks,
      contract: C.CONTRACT_REL[relKey],
      fixes: [
        { k: '계약 방식', v: primary.contract },
        { k: '정산·현금 규칙', v: primary.cash },
        { k: '필요한 파트너·역할', v: primary.partner },
        { k: '피할 거래·투자', v: primary.avoid }
      ]
    };
  }

  /* ---------- 원국 심층 해부 ---------- */

  var POS_DEF = [
    { key: 'year', label: '년주', palace: '초년 · 뿌리', range: '0~15세' },
    { key: 'month', label: '월주', palace: '청년 · 사회', range: '16~30세' },
    { key: 'day', label: '일주', palace: '나 · 배우자', range: '31~45세' },
    { key: 'hour', label: '시주', palace: '말년 · 자녀', range: '46세~' }
  ];

  var REL_AREA = {
    'year-month': '집안과 사회가 맞물리는 지점',
    'year-day': '초년의 습관이 지금의 나에게 남은 자리',
    'year-hour': '집안과 말년이 먼 거리에서 연결되는 지점',
    'month-day': '직장과 내 자리·배우자가 맞물리는 지점',
    'month-hour': '사회와 말년이 이어지는 지점',
    'day-hour': '배우자와 자녀·말년이 맞물리는 지점'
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
      return arr.map(function (j) { return S.JI[j].h + '(' + S.JI[j].han + ')'; }).join('·');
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
    var gt = C.GYEOK_TEXT[gk.name] || { head: gk.name, body: '' };
    var SS_GLOSS = {
      비견: '내 주관과 경쟁의 기운', 겁재: '몫을 나누는 경쟁의 기운',
      식신: '재능을 편하게 꺼내 쓰는 기운', 상관: '표현하고 드러내는 기운',
      편재: '크게 들고 나는 돈의 기운', 정재: '꾸준히 쌓이는 돈의 기운',
      편관: '세게 조여오는 책임과 압박의 기운', 정관: '반듯한 책임과 평판의 기운',
      편인: '남다르게 파고드는 배움의 기운', 정인: '배우고 도움받는 기운'
    };
    var gyeokBody = '태어난 달의 지지 ' + gk.monthJiH + '(' + gk.monthJiHan + ') 속 중심 기운인 ' +
      gk.jeonggiH + '(' + gk.jeonggiHan + ')' + josaS(gk.jeonggiH, '이', '가') + ' 나(일간)에게 ' +
      gk.ss + '(' + (SS_GLOSS[gk.ss] || '') + ')' + josaS(gk.ss, '으로', '로') + ' 작용해 ' + gk.name + '이 섭니다. ';
    gyeokBody += gk.tugan
      ? '이 중심 기운 ' + gk.jeonggiH + '이 ' + gk.tuganPillars.join('·') + ' 기둥의 겉글자(천간)에도 그대로 올라와 있어, 성격의 뼈대가 겉으로도 또렷하게 보입니다. '
      : '이 중심 기운이 겉글자(천간)로 올라오지는 않아, 성격의 뼈대가 밖으로 드러나기보다 안쪽에서 조용히 작동합니다. ';
    if (gk.junggi) {
      var jt = C.SS_TRAIT[gk.junggi.ss] || '';
      gyeokBody += '같은 지지 속 두 번째 기운 ' + gk.junggi.h + '(' + gk.junggi.ss + ')도 함께 깔려 ' +
        jt + josaS(jt, '이', '가') + ' 격의 결을 더합니다. ';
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
        key: 'balanced', name: '중화 균형', head: '어느 한 힘도 과하지 않은 구조',
        body: '오행과 십성이 크게 치우치지 않았습니다. 강점이 튀지 않는 대신 약점도 적어, 환경과 선택에 따라 결과가 달라집니다. 어느 해에 무엇을 할지 고르는 눈이 이 사주의 재산입니다.'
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
        body: t.body + (area ? ' ' + area + '입니다.' : '')
      });
    }
    rel.gan.forEach(function (r) { pushRel(r); });
    rel.ji.forEach(function (r) { pushRel(r); });
    rel.groups.forEach(function (g) {
      var t = C.REL_TEXT[g.type] || { head: g.type, body: '' };
      relItems.push({
        type: g.type, name: g.name, a: g.pillars.join('·'), b: '', adjacent: true,
        head: g.name + ' — ' + t.head, body: t.body + ' ' + g.pillars.join('·') + '의 ' + g.branches.join('') + '이 ' + g.el + ' 기운으로 묶입니다.'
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
      var t = C.SINSAL_TEXT[s.key] || { head: s.name, body: '' };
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
    var ganList = gans.map(function (r) { return r.ganH + '(' + r.ganSS + ')'; }).join(' · ');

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
      head: '겉으로 보이는 나 — 천간 ' + ganList,
      body: '천간은 여덟 글자 중 위쪽 네 글자로, 사람을 만날 때 바깥에서 먼저 읽히는 자리입니다. ' + ganList + '이 드러나 ' +
        (C.SS_TRAIT[ganTop] || '') + josaS(C.SS_TRAIT[ganTop] || '', '이', '가') + ' 첫인상이 됩니다. ' +
        (ganCount[ganTop] >= 2
          ? '같은 기운이 ' + ganCount[ganTop] + '개 겹쳐 그 성질이 처음 보는 사람에게도 강하게 각인됩니다.'
          : '한 글자씩 다른 결로 서 있어, 상대에 따라 다른 얼굴이 나옵니다.') +
        ' 다만 천간은 포장이기도 해서, 여기서 보이는 모습과 실제 판단이 다를 수 있습니다.'
    };
    var inner = {
      head: '속에 깔린 나 — 지장간 ' + mainHiddenAll.join('·'),
      body: '지지(아래 네 글자)는 겉글자보다 안쪽을 더 많이 담습니다. 그 안에 숨어 있는 글자(지장간) 가운데 가장 무거운 것은 ' + hidTop +
        josaS(hidTop, '으로', '로') + ', ' + (C.SS_TRAIT[hidTop] || '') +
        josaS(C.SS_TRAIT[hidTop] || '', '이', '가') + ' 실제 판단과 행동의 바닥에 깔려 있습니다. ' +
        (hidTop === ganTop
          ? '겉과 속이 같은 결이라, 보이는 모습과 실제가 크게 어긋나지 않습니다. 일관성이 이 사주의 무기입니다.'
          : '겉은 ' + ganTop + ', 속은 ' + hidTop + josaS(hidTop, '으로', '로') + ' 결이 다릅니다. 처음에는 ' +
            (C.SS_TRAIT[ganTop] || '') + ' 쪽으로 보이지만, 가까워질수록 ' + (C.SS_TRAIT[hidTop] || '') +
            ' 쪽이 드러납니다. 이 간극을 아는 사람이 이 사주를 가장 정확히 읽습니다.') +
        (st.label === '신약' ? ' 일간의 힘이 약한 편이라, 속의 기운이 겉으로 올라오기까지 시간이 걸립니다.' : '')
    };

    /* 4대 궁 */
    var palaces = rows.map(function (r) {
      var t = C.PALACE_TEXT[r.key];
      var lead = t ? t.lead : '';
      var mainHidden = r.hidden[r.hidden.length - 1];
      var trait = C.SS_TRAIT[r.ganSS] || '';
      var ganLine = r.key === 'day'
        ? '겉글자(천간) ' + r.ganH + '(' + r.ganHan + ')' + josaS(r.ganH, '은', '는') + ' 나 자신(일간)입니다. 이 자리가 곧 ‘나’이고, 아래 글자 ' + r.jiH + '(' + r.jiHan + ')' + josaS(r.jiH, '이', '가') + ' 내가 앉는 자리입니다.'
        : '겉글자(천간) ' + r.ganH + '(' + r.ganHan + ')' + josaS(r.ganH, '이', '가') + ' ' + r.ganSS + '(나를 기준으로 본 기운의 이름)' + josaS(r.ganSS, '으로', '로') + ' 서서 ' + trait + josaS(trait, '으로', '로') + ' 이 자리를 씁니다.';
      var unsLine = '아래 글자 ' + r.jiH + '(' + r.jiHan + ')' + josaS(r.jiH, '은', '는') + ' 기운의 단계로 ' + r.unsung.name + '(' + r.unsung.han + ') — ' +
        ((C.UNSUNG_TEXT[r.unsung.name] || {}).short || '') + '.';
      var hidTrait = mainHidden ? (C.SS_TRAIT[mainHidden.ss] || '') : '';
      var hidLine = '그 안에 숨은 글자(지장간)로는 ' + r.hidden.map(function (h) {
        return h.role + ' ' + h.h + '(' + h.ss + ')';
      }).join(' · ') + josaS(mainHidden ? mainHidden.h : '기', '이', '가') + ' 깔려 ' +
        (hidTrait ? hidTrait + josaS(hidTrait, '이', '가') + ' 이 자리의 실제 동력입니다.' : '있습니다.');
      var gmLine = r.gongmang
        ? '공망(비어서 잘 채워지지 않는 자리)에 듭니다. 여기서 얻으려 하기보다 다른 자리에서 채우는 편이 낫습니다.'
        : (r.gongmangYear ? '년주 기준 공망(비어서 잘 채워지지 않는 자리)에 걸려 있습니다. 집안·초년의 몫이 비어 있어 스스로 만들어야 하는 자리입니다.' : '');
      var relLine = '';
      if (touch[r.label] && touch[r.label].length) {
        var lastRel = touch[r.label][touch[r.label].length - 1];
        relLine = '다른 주와는 ' + touch[r.label].join(', ') + josaS(lastRel, '으로', '로') +
          ' 얽혀 있어, 이 자리의 일이 그 관계를 통해 실제 사건으로 나타납니다.';
      }
      return {
        key: r.key, title: t ? t.title : r.label, label: r.label,
        palace: r.palace, range: r.range,
        head: (r.key === 'day' ? '일간(나)' : r.ganSS + ' 겉') + ' · ' + (mainHidden ? mainHidden.ss + ' 속' : ''),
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
          ? '2027 정미년 미(未)가 내 공망(비어서 잘 채워지지 않는 자리)에 듭니다. 그해에 잡은 기회가 채워지지 않고 지나가기 쉬우니, 벌이기보다 남기는 일에 집중하는 편이 낫습니다.'
          : '2027 정미년 미(未)는 내 공망에 들지 않아, 그해의 움직임이 실제 결과로 남기 좋은 자리입니다.'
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
      balanceTitle = '한쪽으로 크게 기운 구조';
      balanceBody = top.el + ' 기운이 ' + top.count + '개로 가장 강하고, ' +
        (zeros.length ? (zeros.map(function (z) { return z.el; }).join('·') + ' 기운이 아예 없습니다. ') : '') +
        '강점은 확실하지만 그 힘에 기대는 습관이 생기면 약한 쪽에서 새기 쉽습니다. 부족한 ' +
        (zeros.length ? zeros[0].el : sorted[sorted.length - 1].el) + ' 기운을 사람·환경·루틴으로 보충하는 것이 이 사주의 핵심 처방입니다.';
    } else if (maxCnt <= 2) {
      balanceTitle = '오행이 고르게 섞인 구조';
      balanceBody = '다섯 기운이 크게 치우치지 않았습니다. 어느 한 곳에 몰리지 않아 판단이 균형적이고, 환경이 바뀌어도 적응이 빠릅니다. 대신 한 가지에 미치듯 파고드는 힘은 상대적으로 약하니, 스스로 기한과 목표를 정해 몰입을 만들어야 합니다.';
    } else {
      balanceTitle = top.el + ' 기운이 이끄는 구조';
      balanceBody = top.el + '(' + top.count + '개)' + josaS(top.el, '과', '와') + ' ' + second.el + '(' + second.count + '개)' + josaS(second.el, '이', '가') + ' 중심을 잡고 있습니다. ' +
        '이 두 기운이 무의식의 판단 기준이 되니, 잘 쓰면 사람을 읽고 판을 짜는 감각이 되고, 잘못 쓰면 같은 실수를 반복하는 이유가 됩니다.';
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
    var oneLine = '2027 정미년 — ' + yGanTheme.title;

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
        gan: '정(丁)', ji: '미(未)',
        ganSS: ySS, jiSS: yJiSS, rel: yRel,
        title: yGanTheme.title,
        body: yGanTheme.b + ' ' + strengthSS(st, ySS) +
          ((ss.map[ySS] || 0) === 0
            ? ' 원국에는 ' + ySS + ' 기운이 없어, 2027년에 처음 들어오는 기운이라 체감이 또렷합니다.'
            : ' 원국에도 ' + ySS + ' 기운이 ' + ss.map[ySS] + '개 있어, 익숙한 기운이 한 번 더 실리는 해입니다.'),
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
