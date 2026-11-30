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
      portraitWebp: 'assets/img/intro-1.webp?v=20261130i',
      portraitJpg: 'assets/img/intro-1.jpg?v=20261130i',
      faceWebp: 'assets/img/face-m.webp?v=20261130i',
      faceJpg: 'assets/img/face-m.jpg?v=20261130i',
      panel1: { webp: 'assets/img/intro-1.webp?v=20261130i', jpg: 'assets/img/intro-1.jpg?v=20261130i', pos: 'center 16%' },
      panel2: { webp: 'assets/img/intro-2.webp?v=20261130i', jpg: 'assets/img/intro-2.jpg?v=20261130i', pos: 'center 32%' },
      alt1: '검은 예복을 입은 남자 사주가가 붉은 인연의 실과 엽전을 쥐고 사주를 읽는 컷',
      alt2: '어두운 방에서 금빛 사주 판을 내려다보는 남자 사주가의 컷'
    },
    m: {
      key: 'm',
      name: '여자 사주가',
      short: '여',
      portraitWebp: 'assets/img/intro-f.webp?v=20261130i',
      portraitJpg: 'assets/img/intro-f.jpg?v=20261130i',
      faceWebp: 'assets/img/face-f.webp?v=20261130i',
      faceJpg: 'assets/img/face-f.jpg?v=20261130i',
      panel1: { webp: 'assets/img/intro-f.webp?v=20261130i', jpg: 'assets/img/intro-f.jpg?v=20261130i', pos: 'center 16%' },
      panel2: { webp: 'assets/img/intro-f.webp?v=20261130i', jpg: 'assets/img/intro-f.jpg?v=20261130i', pos: 'center 74%' },
      alt1: '붉은 실과 황금 부채를 든 여자 사주가가 사주 명반 앞에서 시선을 내리는 컷',
      alt2: '황금 부채를 펼친 여자 사주가와 붉은 초 — 돈의 흐름을 읽는 컷'
    }
  };

  function pick(gender) { return TELLER[gender === 'm' ? 'm' : 'f']; }

  /* ---------- 본문 파트 컷신 5장 ----------
   *  각 파트(힘의 균형·성격의 뼈대·인생 네 구간·부딪히고 붙는 자리·10년의 흐름)에
   *  들어가는 장면 컷. 화면(index.html)·PDF(printdoc.js)가 같은 파일·같은 번호를 쓴다.
   */
  var IMG_V = '?v=20261130i';
  var CUTS = {
    'money-leak': {
      no: 'CUT 01', label: '돈 새는 구멍',
      jpg: 'assets/img/cut-money-leak.jpg' + IMG_V, webp: 'assets/img/cut-money-leak.webp' + IMG_V,
      pos: 'center 34%',
      alt: '검은 예복의 사주가가 황금 저울과 엽전, 붉은 실 사이에서 돈이 새는 자리를 짚는 컷'
    },
    contract: {
      no: 'CUT 02', label: '계약·문서',
      jpg: 'assets/img/cut-contract.jpg' + IMG_V, webp: 'assets/img/cut-contract.webp' + IMG_V,
      pos: 'center 34%',
      alt: '붉은 인장이 찍힌 검은 계약서와 도장 — 2027 계약·문서의 컷'
    },
    realestate: {
      no: 'CUT 03', label: '부동산·입지',
      jpg: 'assets/img/cut-realestate.jpg' + IMG_V, webp: 'assets/img/cut-realestate.webp' + IMG_V,
      pos: 'center 34%',
      alt: '달빛 아래 산과 강, 도시, 황금 나침반이 겹친 부동산 입지 컷'
    },
    strength: {
      no: 'CUT 04', label: '힘의 균형',
      jpg: 'assets/img/cut-strength.jpg' + IMG_V, webp: 'assets/img/cut-strength.webp' + IMG_V,
      pos: 'center 30%',
      alt: '수정 구슬에 깃든 금빛 기운을 손바닥에 올려 든 사주가 — 신강·신약과 용신의 컷'
    },
    structure: {
      no: 'CUT 05', label: '성격의 뼈대',
      jpg: 'assets/img/cut-structure.jpg' + IMG_V, webp: 'assets/img/cut-structure.webp' + IMG_V,
      pos: 'center 26%',
      alt: '금빛 명반 위에 궁궐 도면을 띄우고 금패를 든 사주가 — 격국과 사주 구조의 컷'
    },
    pillars: {
      no: 'CUT 06', label: '인생 네 구간',
      jpg: 'assets/img/cut-pillars.jpg' + IMG_V, webp: 'assets/img/cut-pillars.webp' + IMG_V,
      pos: 'center 32%',
      alt: '황금 봉황 기둥 네 개 사이에 선 사주가 — 년주·월주·일주·시주 네 기둥의 컷'
    },
    clash: {
      no: 'CUT 07', label: '부딪히고 붙는 자리',
      jpg: 'assets/img/cut-clash.jpg' + IMG_V, webp: 'assets/img/cut-clash.webp' + IMG_V,
      pos: 'center 30%',
      alt: '황금 부채와 금빛 실이 사방으로 뻗는 사주가 — 합·충·형·파·해와 신살의 컷'
    },
    daeun: {
      no: 'CUT 08', label: '10년의 흐름',
      jpg: 'assets/img/cut-daeun.jpg' + IMG_V, webp: 'assets/img/cut-daeun.webp' + IMG_V,
      pos: 'center 30%',
      alt: '거대한 천체 시계의 바퀴를 돌리는 사주가 — 10년 대운의 컷'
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

  /* ---------- ⑥ 힘의 균형 — 신강/신약 · 용신희신기신 ---------- */
  function strengthLine(rep, gender) {
    var st = rep.strength, ys = rep.yongsin;
    var my = b(st.label + ' ' + st.ratio + '%');
    var yongWord = ys.yongEl + '(' + ys.yongHan + ')' + (ys.huiEl ? '·' + ys.huiEl + '(' + ys.huiHan + ')' : '');
    var yong = b(yongWord);
    var gi = b(ys.giEl + '(' + ys.giHan + ')');
    var dir = (ys.rx && ys.rx.dir) ? ys.rx.dir : '';
    var bent = st.label === '신강'
      ? (gender === 'm' ? '밀어붙일 힘은 넘치는데, 그 힘이 어디로 새는지가 문제야' : '밀어붙이는 힘은 넘치는데, 새는 방향을 모르면 지출만 커져')
      : st.label === '신약'
        ? (gender === 'm' ? '밀어붙일 힘은 있는데 혼자 밀면 중간에 꺾여' : '혼자 밀면 중간에 꺾이는 편이라 다른 힘을 빌려야 결과가 남아')
        : (gender === 'm' ? '크게 기울지 않아, 어디에 쓰느냐로 판이 갈려' : '크게 기울지 않아, 어디에 쓰느냐로 판이 갈리는 사주야');
    if (gender === 'm') {
      return '네 힘은 ' + my + ' — ' + bent + '. ' +
        '새는 쪽은 ' + gi + ', 채울 쪽은 ' + yong + '. ' + (dir ? b(dir) + ' 사람·자리에서 힘이 차.' : '그 기운 쪽으로 사람과 자리를 옮겨.');
    }
    return '힘은 ' + my + ' — ' + bent + '. ' + yong + josa(yongWord, '을', '를') + ' 빌려 쓰고, ' +
      gi + ' 쪽 약속은 먼저 덜어내. ' + (dir ? '채우는 방향은 ' + b(dir) + '.' : '');
  }

  /* ---------- ⑦ 성격의 뼈대 — 격국 · 사주 핵심 구조 ---------- */
  function structureLine(rep, gender) {
    var wg = rep.wonguk || {};
    var gk = wg.gyeok || {};
    var pat = (wg.patterns && wg.patterns[0]) || null;
    var name = b(gk.name || '내 격');
    var patName = pat ? b(pat.name) : '';
    var patHead = pat && pat.head ? esc(pat.head) : '';
    if (gender === 'm') {
      return '네 뼈대는 ' + name + (gk.ss ? ' — 월지 기운이 ' + b(gk.ss) : '') + '. ' +
        (pat ? '구조는 ' + patName + ' · ' + patHead + '. ' : '') +
        '이 구조대로 움직이면 돈이 붙고, 반대로 가면 같은 자리에서 계속 새.';
    }
    return '타고난 격은 ' + name + (gk.ss ? ', 월지 중심 기운은 ' + b(gk.ss) : '') + '. ' +
      (pat ? '핵심 구조는 ' + patName + ' · ' + patHead + '. ' : '') +
      '이 결을 거스르는 선택만 유독 손해로 돌아와. 결정 전에 이 한 줄부터 떠올려.';
  }

  /* ---------- ⑧ 인생 네 구간 — 년주·월주·일주·시주 ---------- */
  function pillarsLine(rep, gender) {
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
      ? '지금은 ' + b(nowKey2) + ' 자리 — ' + b(nowName) + (nowDesc ? ', ' + nowDesc : '')
      : '지금 서 있는 자리부터 봐';
    var gmLine = gm.length
      ? b(gm.join('·')) + josa(gm[gm.length - 1], '은', '는') + ' 공망이라 거기서 얻으려 하면 비어.'
      : '';
    var nowAdvice = !nowRow ? '지금 서 있는 자리부터 봐.' :
      nowRow.key === 'year' ? '이 구간에 깔린 습관이 평생 같이 가.' :
      nowRow.key === 'month' ? '이 구간에 벌어야 다음 자리로 넘어가.' :
      nowRow.key === 'day' ? '돈도 관계도 여기서 판이 짜여.' :
      '여기서 남긴 것이 평판으로 남아.';
    if (gender === 'm') {
      return flow + '. ' + now + '. ' + nowAdvice + (gmLine ? ' ' + gmLine : '');
    }
    return flow + '. ' + now + '. ' + (gmLine ? gmLine + ' ' : '') +
      '네 사주는 이 칸들이 순서대로 열리니, 지금 칸에서 할 일만 정확히 하면 돼.';
  }

  /* ---------- ⑨ 부딪히고 붙는 자리 — 합충형파해 · 신살 ---------- */
  function clashLine(rep, gender) {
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
    var adviceF = hit ? '부딪히는 자리는 감정이 아니라 절차로 풀어.' : '붙는 자리를 일부러 만들어 써.';
    if (gender === 'm') {
      var adviceM = hit
        ? (warn.length ? '그 별이 걸린 달엔 서류와 말을 두 번 봐.' : '부딪히는 자리에선 서류부터 꺼내.')
        : (stick ? '붙는 자리를 먼저 써먹어.' : '담백한 원국이니 만든 판에서 승부해.');
      return head + '. ' + where + '. ' + noble + care + '. ' + adviceM;
    }
    return head + '. ' + where + '. ' + noble + care + '. ' + adviceF;
  }

  /* ---------- ⑩ 10년의 흐름 — 현재 대운과 다음 대운 ---------- */
  function daeunLine(rep, gender) {
    var d = rep.daeun;
    var cur = d.current || {};
    var list = d.list || [];
    var next = list[d.currentIndex + 1] || null;
    var span = (cur.startAge != null ? cur.startAge + '–' + cur.endAge + '세' : '');
    var toneWord = cur.tone === 'good' ? '힘이 실리는' : cur.tone === 'bad' ? '지켜야 하는' : '담백한';
    var ssWord = (cur.ganSS || '') + (cur.jiSS && cur.jiSS !== cur.ganSS ? '·' + cur.jiSS : '');
    var curLine = b(cur.label || '지금') + ' 대운' + (span ? ', ' + span : '') + ' — ' +
      b(ssWord) + josa(ssWord, '이', '가') + ' 깔린 ' + toneWord + ' 10년';
    var nextLine = next
      ? '다음은 ' + b(next.label) + '(' + next.startAge + '–' + next.endAge + '세), ' + b(next.ganSS + '·' + next.jiSS) + ' 대운'
      : '이 대운이 마지막 구간';
    if (d.upcoming) {
      return '아직 첫 대운이 열리기 전 — ' + b(list[0] ? list[0].label : '첫 대운') + '부터 10년이 바뀌어. ' +
        (gender === 'm' ? '지금은 준비 구간이야. 그 10년에 뭘 들고 들어갈지가 전부.' : '대운이 열리기 전에 몸값과 기반을 올려 두면 그 10년이 통째로 달라져.');
    }
    var advF = cur.tone === 'bad' ? '확장보다 유지야. 이 10년에 벌린 것은 다음에 회수된다고 봐.'
      : cur.tone === 'good' ? '지금 벌어서 다음 구간에 지켜.'
      : '지금 남긴 것이 다음 대운의 그릇이 돼.';
    if (gender === 'm') {
      var advM = cur.tone === 'bad' ? '지금은 지킬 때 — 새는 것부터 막아.'
        : cur.tone === 'good' ? '지금 벌어서 다음에 넘겨.'
        : '지금 남긴 게 다음 판이 돼.';
      return curLine + '. ' + nextLine + ' — ' + advM;
    }
    return curLine + '. ' + nextLine + ' — ' + advF;
  }

  /* ---------- 티저에 띄울 사주가 한마디 ---------- */
  function teaserFaceLine(gender) {
    return gender === 'm' ? '여자 사주가 · 해독 중' : '남자 사주가 · 해독 중';
  }

  var API = {
    TELLER: TELLER,
    CUTS: CUTS,
    cutOf: cut,
    tellerOf: pick,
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
