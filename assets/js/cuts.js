/* ============================================================
 * 월령 · 사주가(四柱家) 컷 문구 (cuts.js)
 *
 *  - 리포트 본문 중간에 끼어드는 일러스트 컷과 말풍선 문구를 만든다.
 *  - 성별에 따라 사주가가 갈린다: 여성 사용자 → 남자 사주가(intro-1·2),
 *    남성 사용자 → 여자 사주가(intro-f).
 *  - 문구는 전부 리포트 계산값(돈 새는 구멍·계약 구간·용신 방위·궁합 약한 축)을
 *    그대로 넣어 만든다. DOM을 만지지 않는 순수 함수 모듈이라 테스트한다.
 * ============================================================ */
(function (root) {
  'use strict';

  /* user: 사용자 성별('f' | 'm') → 그 사람을 보는 사주가 */
  var TELLER = {
    f: {
      key: 'f',
      name: '남자 사주가',
      short: '남',
      portraitWebp: 'assets/img/intro-1.webp?v=20261130h',
      portraitJpg: 'assets/img/intro-1.jpg?v=20261130h',
      faceWebp: 'assets/img/face-m.webp?v=20261130h',
      faceJpg: 'assets/img/face-m.jpg?v=20261130h',
      panel1: { webp: 'assets/img/intro-1.webp?v=20261130h', jpg: 'assets/img/intro-1.jpg?v=20261130h', pos: 'center 16%' },
      panel2: { webp: 'assets/img/intro-2.webp?v=20261130h', jpg: 'assets/img/intro-2.jpg?v=20261130h', pos: 'center 32%' },
      alt1: '검은 예복을 입은 남자 사주가가 붉은 인연의 실과 엽전을 쥐고 사주를 읽는 컷',
      alt2: '어두운 방에서 금빛 사주 판을 내려다보는 남자 사주가의 컷'
    },
    m: {
      key: 'm',
      name: '여자 사주가',
      short: '여',
      portraitWebp: 'assets/img/intro-f.webp?v=20261130h',
      portraitJpg: 'assets/img/intro-f.jpg?v=20261130h',
      faceWebp: 'assets/img/face-f.webp?v=20261130h',
      faceJpg: 'assets/img/face-f.jpg?v=20261130h',
      panel1: { webp: 'assets/img/intro-f.webp?v=20261130h', jpg: 'assets/img/intro-f.jpg?v=20261130h', pos: 'center 16%' },
      panel2: { webp: 'assets/img/intro-f.webp?v=20261130h', jpg: 'assets/img/intro-f.jpg?v=20261130h', pos: 'center 74%' },
      alt1: '붉은 실과 황금 부채를 든 여자 사주가가 사주 명반 앞에서 시선을 내리는 컷',
      alt2: '황금 부채를 펼친 여자 사주가와 붉은 초 — 돈의 흐름을 읽는 컷'
    }
  };

  function pick(gender) { return TELLER[gender === 'm' ? 'm' : 'f']; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function b(s) { return '<b>' + esc(s) + '</b>'; }

  /* ---------- 값 뽑기(없어도 문구가 깨지지 않게) ---------- */
  function firstLeak(rep) {
    try { return (rep.leakFix.leaks && rep.leakFix.leaks[0] && rep.leakFix.leaks[0].title) || rep.leakFix.head || ''; }
    catch (e) { return ''; }
  }
  function bestMonth(rep) {
    try { return rep.wealth.best ? rep.wealth.best.no : null; } catch (e) { return null; }
  }
  function defendMonth(rep) {
    try { return (rep.wealth.defend && rep.wealth.defend[0]) ? rep.wealth.defend[0].no : null; } catch (e) { return null; }
  }
  function yongEl(rep) {
    try { return rep.yongsin.yongEl || ''; } catch (e) { return ''; }
  }
  function yongDir(rep) {
    try { return rep.yongsin.rx.dir || ''; } catch (e) { return ''; }
  }
  function iljuName(rep) {
    try { return rep.dayMaster.name + ' · ' + rep.ilju.title; } catch (e) { return '내 사주'; }
  }

  /* ---------- ① 돈 새는 구멍 ---------- */
  function leakLine(rep, gender) {
    var leak = firstLeak(rep);
    var head = leak ? b(leak) : '네 사주에 찍힌 자리';
    if (gender === 'm') {
      return '돈이 새는 데는 두 가지야. ' + head + ', 그리고 그걸 반복하는 습관. ' +
        '네 사주엔 둘이 같이 찍혀 있어. 지금부터 하나씩 막자, 순서는 내가 알려줄게.';
    }
    return '네 사주에서 돈이 새는 자리, ' + head + '. ' +
      '못 벌어서가 아니야. 막는 순서를 몰라서지. 이건 네가 통제할 수 있는 자리다.';
  }

  /* ---------- ② 계약·문서 ---------- */
  function contractLine(rep, gender) {
    var best = bestMonth(rep);
    var def = defendMonth(rep);
    var when = best ? b(best + '월') : b('공격 구간');
    var hold = def ? b(def + '월') : b('방어 구간');
    if (gender === 'm') {
      return '계약서는 ' + when + '에 펴. 그 전엔 서명란에 손대지 말고 조건만 다시 읽어. ' +
        hold + '에 도장부터 찍으면 조건은 네가 지고, 돈은 상대가 가져가.';
    }
    return '서명은 ' + when + '까지 기다려. ' +
      hold + '엔 큰 결제도 미뤄. 네 사주는 조급하게 도장 찍을 때마다 손해를 봤어.';
  }

  /* ---------- ③ 부동산·입지 ---------- */
  function estateLine(rep, gender) {
    var yong = yongEl(rep);
    var dir = yongDir(rep);
    var where = yong ? b(yong + ' 기운') : '네게 부족한 기운';
    var to = dir ? b(dir) : '그 방위';
    if (gender === 'm') {
      return '집은 ' + where + ' 쪽이야. ' + to + '으로 앉은 집이 네 돈을 덜 흘려. ' +
        '반대쪽에서 크게 지르면, 이사하고 몇 달 만에 후회해.';
    }
    return '부동산은 ' + where + '. ' + to + ' 쪽 동네에서 네가 채워지고, 반대쪽에선 새. ' +
      '집 볼 때 이 방위부터 확인해.';
  }

  /* ---------- ④ 2인 돈궁합 ---------- */
  function gunghapLine(res, gender) {
    var weak = '';
    try { weak = res.prescription.weakestName || ''; } catch (e) { weak = ''; }
    var axis = weak ? b(weak) : '가장 약한 축';
    if (gender === 'm') {
      return '두 사람 중 ' + axis + '이 제일 약해. 그 축은 반씩 나누지 말고 한 사람이 끝까지 책임져. ' +
        '둘 다 손대면 서로 미루다가 결국 돈이 먼저 나가.';
    }
    return axis + '에서 새. 둘이 같이 결정하면 좋아 보이지만, 그 축만은 담당을 한 명으로 못 박아. ' +
      '누가 최종 서명자인지 정하는 것부터 시작해.';
  }

  /* ---------- ⑤ PDF 표지 풀쿼트 ---------- */
  function coverQuote(rep, gender) {
    var ilju = iljuName(rep);
    var leak = firstLeak(rep);
    var tail = leak ? esc(leak) + '부터 막는 것' : '새는 자리부터 막는 것';
    if (gender === 'm') {
      return '“' + esc(ilju) + '인 네가 2027년에 돈을 지키는 방법은 하나야 — ' + tail + '.”';
    }
    return '“' + esc(ilju) + '. 벌어도 비는 통장은 운이 아니야. 2027년엔 ' + tail + '.”';
  }

  /* ---------- 티저에 띄울 사주가 한마디 ---------- */
  function teaserFaceLine(gender) {
    return gender === 'm' ? '여자 사주가 · 해독 중' : '남자 사주가 · 해독 중';
  }

  var API = {
    TELLER: TELLER,
    tellerOf: pick,
    leakLine: leakLine,
    contractLine: contractLine,
    estateLine: estateLine,
    gunghapLine: gunghapLine,
    coverQuote: coverQuote,
    teaserFaceLine: teaserFaceLine
  };

  root.WolryeongCuts = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
