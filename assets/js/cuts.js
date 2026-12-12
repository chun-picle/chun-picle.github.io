/* ============================================================
 * 월령 · 양도사·냥도사 컷 문구 (cuts.js)
 *
 *  - 리포트 본문 중간에 끼어드는 일러스트 컷과 말풍선 문구를 만든다.
 *  - 캐릭터는 둘: 양도사(돈복 70 담당, 다정한 도사 반말)와
 *    냥도사(일반 운세 30 + 현실 체크 담당, 짧고 도도한 반말).
 *    성별과 무관하게 둘 다 항상 등장한다.
 *  - 문구는 전부 리포트 계산값(돈 새는 구멍·계약 구간·용신 방위·궁합 약한 축)을
 *    그대로 넣어 만든다. DOM을 만지지 않는 순수 함수 모듈이라 테스트한다.
 * ============================================================ */
(function (root) {
  'use strict';

  var IMG_V = '?v=20261212i';

  var CHARACTERS = {
    yang: {
      key: 'yang',
      name: '양도사',
      short: '양',
      portraitWebp: 'assets/img/intro-1.webp' + IMG_V,
      portraitJpg: 'assets/img/intro-1.jpg' + IMG_V,
      faceWebp: 'assets/img/face-m.webp' + IMG_V,
      faceJpg: 'assets/img/face-m.jpg' + IMG_V,
      panel: { webp: 'assets/img/intro-1.webp' + IMG_V, jpg: 'assets/img/intro-1.jpg' + IMG_V, pos: 'center 16%' },
      alt: '검은 갓에 색동 소매 저고리와 옥색 두루마기를 입고 금빛 복주머니를 건네는 양도사의 컷'
    },
    nyang: {
      key: 'nyang',
      name: '냥도사',
      short: '냥',
      portraitWebp: 'assets/img/intro-f.webp' + IMG_V,
      portraitJpg: 'assets/img/intro-f.jpg' + IMG_V,
      faceWebp: 'assets/img/face-f.webp' + IMG_V,
      faceJpg: 'assets/img/face-f.jpg' + IMG_V,
      panel: { webp: 'assets/img/intro-f.webp' + IMG_V, jpg: 'assets/img/intro-f.jpg' + IMG_V, pos: 'center 16%' },
      alt: '댕기 머리에 옥색 저고리와 남색 배자를 입고 팔짱 낀 냥도사의 컷'
    }
  };

  function characterOf(who) { return CHARACTERS[who] || CHARACTERS.yang; }

  /* 표지·대표 표기용 듀오 정보 (성별 무관) */
  function tellerOf() {
    return {
      key: 'duo',
      name: '양도사 · 냥도사',
      short: '양·냥',
      portraitWebp: 'assets/img/cut-clash.webp' + IMG_V,
      portraitJpg: 'assets/img/cut-clash.jpg' + IMG_V,
      faceWebp: CHARACTERS.yang.faceWebp,
      faceJpg: CHARACTERS.yang.faceJpg
    };
  }

  /* ---------- 본문 파트 컷신 8장 ----------
   *  화면(index.html)·PDF(printdoc.js)가 같은 파일·같은 번호를 쓴다.
   *  돈 컷(01~03)은 양도사, 일반 컷(04~06·08)은 냥도사, 07은 둘 다.
   */
  var CUTS = {
    'money-leak': {
      no: 'CUT 01', label: '돈 새는 구멍', who: 'yang',
      jpg: 'assets/img/cut-money-leak.jpg' + IMG_V, webp: 'assets/img/cut-money-leak.webp' + IMG_V,
      pos: 'center 34%',
      alt: '한복 차림 양도사가 복주머니 옆구리의 구멍을 꿰매는 장면 — 돈 새는 구멍의 컷'
    },
    contract: {
      no: 'CUT 02', label: '계약·문서', who: 'yang',
      jpg: 'assets/img/cut-contract.jpg' + IMG_V, webp: 'assets/img/cut-contract.webp' + IMG_V,
      pos: 'center 34%',
      alt: '한복 차림 양도사가 계약서 두루마리에 붉은 도장을 찍는 장면 — 2027 계약·문서의 컷'
    },
    realestate: {
      no: 'CUT 03', label: '부동산·입지', who: 'yang',
      jpg: 'assets/img/cut-realestate.jpg' + IMG_V, webp: 'assets/img/cut-realestate.webp' + IMG_V,
      pos: 'center 34%',
      alt: '한복 차림 양도사가 기와집 모형 옆에서 금빛 열쇠를 든 장면 — 부동산·입지의 컷'
    },
    strength: {
      no: 'CUT 04', label: '힘의 균형', who: 'nyang',
      jpg: 'assets/img/cut-strength.jpg' + IMG_V, webp: 'assets/img/cut-strength.webp' + IMG_V,
      pos: 'center 30%',
      alt: '한복 차림 냥도사가 복주머니와 사주책을 저울에 올려 균형을 보는 장면 — 신강·신약과 용신의 컷'
    },
    structure: {
      no: 'CUT 05', label: '성격의 뼈대', who: 'nyang',
      jpg: 'assets/img/cut-structure.jpg' + IMG_V, webp: 'assets/img/cut-structure.webp' + IMG_V,
      pos: 'center 26%',
      alt: '한복 차림 냥도사가 네 기둥 블록을 차곡차곡 쌓는 장면 — 격국과 사주 구조의 컷'
    },
    pillars: {
      no: 'CUT 06', label: '인생 네 구간', who: 'nyang',
      jpg: 'assets/img/cut-pillars.jpg' + IMG_V, webp: 'assets/img/cut-pillars.webp' + IMG_V,
      pos: 'center 32%',
      alt: '한복 차림 냥도사가 사주 두루마리를 펼쳐 짚어주는 장면 — 년주·월주·일주·시주 네 기둥의 컷'
    },
    clash: {
      no: 'CUT 07', label: '부딪히고 붙는 자리', who: 'nyang',
      jpg: 'assets/img/cut-clash.jpg' + IMG_V, webp: 'assets/img/cut-clash.webp' + IMG_V,
      pos: 'center 30%',
      alt: '한복 차림 양도사와 냥도사가 살짝 부딪혀 별이 튀는 장면 — 합·충·형·파·해와 신살의 컷'
    },
    daeun: {
      no: 'CUT 08', label: '10년의 흐름', who: 'nyang',
      jpg: 'assets/img/cut-daeun.jpg' + IMG_V, webp: 'assets/img/cut-daeun.webp' + IMG_V,
      pos: 'center 30%',
      alt: '한복 차림 냥도사가 계절이 그려진 둥근 달력 바퀴를 돌리는 장면 — 10년 대운의 컷'
    }
  };

  function cut(key) { return CUTS[key] || null; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function b(s) { return '<b>' + esc(s) + '</b>'; }

  /* 받침에 맞춰 조사만 붙인다 — '토(土)를', '편관·편재가' 처럼. 한자가 괄호로 붙어도 마지막 한글을 본다 */
  function josa(word, withB, withoutB) {
    var w = String(word == null ? '' : word).replace(/\([^)]*\)/g, '');
    var ch = w.charAt(w.length - 1);
    var c = ch.charCodeAt(0);
    if (c < 0xAC00 || c > 0xD7A3) return withoutB;
    return ((c - 0xAC00) % 28 !== 0) ? withB : withoutB;
  }

  function unsungShort(name) {
    try {
      var t = root.CONTENT && root.CONTENT.UNSUNG_TEXT && root.CONTENT.UNSUNG_TEXT[name];
      return t ? t.short : '';
    } catch (e) { return ''; }
  }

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

  /* ---------- 양도사 말풍선 (돈복) ---------- */

  /* ① 돈 새는 구멍 */
  function leakLine(rep) {
    var leak = firstLeak(rep);
    var head = leak ? b(leak) : '네 사주에 찍힌 자리';
    return '복주머니가 새는 자리는 여기란다. ' + head + '. ' +
      '못 벌어서가 아니야. 막는 순서를 몰라서지. 하나씩 꿰매면 복이 남는 법이야.';
  }

  /* ② 계약·문서 */
  function contractLine(rep) {
    var best = bestMonth(rep);
    var def = defendMonth(rep);
    var when = best ? b(best + '월') : b('공격 구간');
    var hold = def ? b(def + '월') : b('방어 구간');
    return '서명은 ' + when + '까지 기다리렴. ' +
      hold + '엔 큰 결제도 미뤄. 네 사주는 조급하게 도장 찍을 때마다 복이 샜단다.';
  }

  /* ③ 부동산·입지 */
  function estateLine(rep) {
    var yong = yongEl(rep);
    var dir = yongDir(rep);
    var where = yong ? b(yong + ' 기운') : '네게 부족한 기운';
    var to = dir ? b(dir) : '그 방위';
    return '집은 ' + where + ' 쪽이란다. ' + to + '으로 앉은 집이 네 돈을 덜 흘려. ' +
      '반대쪽에서 크게 지르면 이사하고 몇 달 만에 후회하니, 방위부터 확인하렴.';
  }

  /* ④ 2인 돈궁합 */
  function gunghapLine(res) {
    var weak = '';
    try { weak = res.prescription.weakestName || ''; } catch (e) { weak = ''; }
    var axis = weak ? b(weak) : '가장 약한 축';
    return '두 사람 복주머니는 ' + axis + '에서 샌단다. 그 축만은 담당을 한 명으로 못 박아. ' +
      '누가 최종 서명자인지 정하는 것부터 시작하렴.';
  }

  /* ⑤ PDF 표지 풀쿼트 */
  function coverQuote(rep) {
    var ilju = iljuName(rep);
    var leak = firstLeak(rep);
    var tail = leak ? esc(leak) + '부터 막는 것' : '새는 자리부터 막는 것';
    return '“' + esc(ilju) + '. 벌어도 비는 통장은 운이 아니란다. 2027년엔 ' + tail + '.”';
  }

  /* ---------- 냥도사 말풍선 (현실 체크) ---------- */

  /* ⑥ 힘의 균형 — 신강/신약 · 용신희신기신 */
  function strengthLine(rep) {
    var st = rep.strength, ys = rep.yongsin;
    var my = b(st.label + ' ' + st.ratio + '%');
    var yongWord = ys.yongEl + '(' + ys.yongHan + ')' + (ys.huiEl ? '·' + ys.huiEl + '(' + ys.huiHan + ')' : '');
    var yong = b(yongWord);
    var gi = b(ys.giEl + '(' + ys.giHan + ')');
    var dir = (ys.rx && ys.rx.dir) ? ys.rx.dir : '';
    var bent = st.label === '신강'
      ? '밀어붙일 힘은 넘치는데, 그 힘이 어디로 새는지가 문제야'
      : st.label === '신약'
        ? '밀어붙일 힘은 있는데 혼자 밀면 중간에 꺾여'
        : '크게 기울지 않아, 어디에 쓰느냐로 판이 갈려';
    return '네 힘은 ' + my + '. ' + bent + '. ' +
      '채울 쪽은 ' + yong + ', 덜어낼 쪽은 ' + gi + '. ' +
      (dir ? '현실은 ' + b(dir) + ' 사람·자리에서 힘이 차는 구조야.' : '그 기운 쪽으로 사람과 자리를 옮겨.');
  }

  /* ⑦ 성격의 뼈대 — 격국 · 사주 핵심 구조 */
  function structureLine(rep) {
    var wg = rep.wonguk || {};
    var gk = wg.gyeok || {};
    var pat = (wg.patterns && wg.patterns[0]) || null;
    var name = b(gk.name || '내 격');
    var patName = pat ? b(pat.name) : '';
    var patHead = pat && pat.head ? esc(pat.head) : '';
    return '네 뼈대는 ' + name + (gk.ss ? ', 월지 기운이 ' + b(gk.ss) : '') + '. ' +
      (pat ? '구조는 ' + patName + ' · ' + patHead + '. ' : '') +
      '이 구조대로 움직이면 돈이 붙고, 반대로 가면 같은 자리에서 계속 새. 결정 전에 떠올려.';
  }

  /* ⑧ 인생 네 구간 — 년주·월주·일주·시주 */
  function pillarsLine(rep) {
    var wg = rep.wonguk || {};
    var rows = wg.rows || [];
    var age = (rep.daeun && rep.daeun.age) || 0;
    var AREA = { year: '초년', month: '청년', day: '중년', hour: '말년' };
    var nowKey = age <= 15 ? 'year' : age <= 30 ? 'month' : age <= 45 ? 'day' : 'hour';
    var parts = [], nowRow = null, gm = [];
    rows.forEach(function (r) {
      parts.push(AREA[r.key] + ' ' + b(r.unsung ? r.unsung.name : r.jiSS));
      if (r.key === nowKey) nowRow = r;
      if (r.gongmang) gm.push(AREA[r.key]);
    });
    var flow = parts.join(' · ');
    var nowName = '';
    var nowDesc = '';
    var nowKey2 = '';
    if (nowRow) {
      nowName = nowRow.unsung ? nowRow.unsung.name : nowRow.jiSS;
      nowDesc = unsungShort(nowName);
      nowKey2 = AREA[nowRow.key] + '(' + nowRow.label + ')';
    }
    var now = nowRow
      ? '지금은 ' + b(nowKey2) + ' 자리, ' + b(nowName) + (nowDesc ? ' — ' + nowDesc : '')
      : '지금 서 있는 자리부터 봐';
    var gmLine = gm.length
      ? b(gm.join('·')) + josa(gm[gm.length - 1], '은', '는') + ' 공망이라 거기서 얻으려 하면 비어.'
      : '';
    var nowAdvice = !nowRow ? '지금 서 있는 자리부터 봐.' :
      nowRow.key === 'year' ? '이 구간에 깔린 습관이 평생 같이 가.' :
      nowRow.key === 'month' ? '이 구간에 벌어야 다음 자리로 넘어가.' :
      nowRow.key === 'day' ? '돈도 관계도 여기서 판이 짜여.' :
      '여기서 남긴 것이 평판으로 남아.';
    return flow + '. ' + now + '. ' + nowAdvice + (gmLine ? ' ' + gmLine : '');
  }

  /* ⑨ 부딪히고 붙는 자리 — 합충형파해 · 신살 */
  function clashLine(rep) {
    var wg = rep.wonguk || {};
    var rel = wg.relations || [];
    var sinsal = wg.sinsal || [];
    var cnt = { '합': 0, '충': 0, '형': 0, '파': 0, '해': 0 };
    rel.forEach(function (r) { if (cnt[r.type] != null) cnt[r.type]++; });
    var hit = null;
    ['충', '형', '해', '파'].some(function (t) {
      for (var i = 0; i < rel.length; i++) {
        if (rel[i].type === t) { hit = rel[i]; return true; }
      }
      return false;
    });
    var detail = [];
    ['충', '형', '파', '해'].forEach(function (t) { if (cnt[t]) detail.push(t + ' ' + cnt[t]); });
    var stick = cnt['합'];
    var brk = cnt['충'] + cnt['형'] + cnt['파'] + cnt['해'];
    var head = '붙는 자리 ' + b(stick ? '합 ' + stick : '없음') +
      ' · 부딪히는 자리 ' + b(brk ? detail.join('·') : '없음');
    var pair = hit ? hit.a + (hit.b ? '-' + hit.b : '') : '';
    var where = hit
      ? b(pair) + josa(pair, '이', '가') + ' ' + b(hit.name) + josa(hit.name, '으로', '로') + ' 부딪혀'
      : (stick ? '크게 부딪히는 자리 없이 ' + b('합') + '으로만 묶여' : '크게 부딪히는 자리도 묶이는 자리도 없어');
    var good = [], warn = [];
    sinsal.forEach(function (s) {
      if (s.kind === 'good') good.push(s.name);
      else if (s.kind === 'caution') warn.push(s.name);
    });
    var noble = good.length ? '귀인은 ' + b(good.slice(0, 2).join('·')) : '귀인은 원국에 없어 사람으로 채워야 해';
    var care = warn.length ? ', 조심할 별은 ' + b(warn.slice(0, 2).join('·')) : '';
    var advice = hit
      ? (warn.length ? '그 별이 걸린 달엔 서류와 말을 두 번 봐.' : '부딪히는 자리에선 감정 말고 서류부터 꺼내.')
      : (stick ? '붙는 자리를 먼저 써먹어.' : '담백한 원국이니 만든 판에서 승부해.');
    return head + '. ' + where + '. ' + noble + care + '. ' + advice;
  }

  /* ⑩ 10년의 흐름 — 현재 대운과 다음 대운 */
  function daeunLine(rep) {
    var d = rep.daeun;
    var cur = d.current || {};
    var list = d.list || [];
    var next = list[d.currentIndex + 1] || null;
    var span = (cur.startAge != null ? cur.startAge + '–' + cur.endAge + '세' : '');
    var toneWord = cur.tone === 'good' ? '힘이 실리는' : cur.tone === 'bad' ? '지켜야 하는' : '담백한';
    var ssWord = (cur.ganSS || '') + (cur.jiSS && cur.jiSS !== cur.ganSS ? '·' + cur.jiSS : '');
    var curLine = b(cur.label || '지금') + ' 대운' + (span ? ', ' + span : '') + '. ' +
      b(ssWord) + josa(ssWord, '이', '가') + ' 깔린 ' + toneWord + ' 10년';
    var nextLine = next
      ? '다음은 ' + b(next.label) + '(' + next.startAge + '–' + next.endAge + '세), ' + b(next.ganSS + '·' + next.jiSS) + ' 대운'
      : '이 대운이 마지막 구간';
    if (d.upcoming) {
      return '아직 첫 대운이 열리기 전. ' + b(list[0] ? list[0].label : '첫 대운') + '부터 10년이 바뀌어. ' +
        '지금은 준비 구간이야. 그 10년에 뭘 들고 들어갈지가 전부.';
    }
    var adv = cur.tone === 'bad' ? '지금은 지킬 때. 새는 것부터 막아.'
      : cur.tone === 'good' ? '지금 벌어서 다음에 넘겨.'
      : '지금 남긴 게 다음 판이 돼.';
    return curLine + '. ' + nextLine + '. ' + adv;
  }

  /* ---------- 티저에 띄울 한마디 ---------- */
  function teaserFaceLine() {
    return '양도사 · 냥도사 · 해독 중';
  }

  var API = {
    CHARACTERS: CHARACTERS,
    CUTS: CUTS,
    cutOf: cut,
    characterOf: characterOf,
    tellerOf: tellerOf,
    leakLine: leakLine,
    contractLine: contractLine,
    estateLine: estateLine,
    gunghapLine: gunghapLine,
    strengthLine: strengthLine,
    structureLine: structureLine,
    pillarsLine: pillarsLine,
    clashLine: clashLine,
    daeunLine: daeunLine,
    coverQuote: coverQuote,
    teaserFaceLine: teaserFaceLine
  };

  root.WolryeongCuts = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
