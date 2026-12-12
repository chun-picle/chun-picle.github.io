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

  var JA = root.WolryeongJA || {
    el: function (v) { return v; }, elYomi: function (v) { return v; },
    tenGod: function (v) { return v; }, stem: function (v) { return v; },
    branch: function (v) { return v; }, pillar: function (v) { return v; },
    animal: function (v) { return v; }, unsung: function (v) { return v; },
    strength: function (v) { return v; }, gyeok: function (v) { return v; },
    pos: function (v) { return v; }, sinsal: function (v) { return v; },
    relation: function (v) { return v; }, monthName: function (v) { return v; },
    kanji: function (v) { return v; }, t: function (v) { return v; }
  };

  /* 오행 표시 — JA가 없으면 한자(han)로 폴백 */
  function elHan(el, han) {
    var e = JA.el(el);
    return (e === el && han) ? han : e;
  }

  var CHARACTERS = {
    yang: {
      key: 'yang',
      name: 'ヤンドサ',
      short: 'ヤン',
      portraitWebp: 'assets/img/intro-1.webp' + IMG_V,
      portraitJpg: 'assets/img/intro-1.jpg' + IMG_V,
      faceWebp: 'assets/img/face-m.webp' + IMG_V,
      faceJpg: 'assets/img/face-m.jpg' + IMG_V,
      panel: { webp: 'assets/img/intro-1.webp' + IMG_V, jpg: 'assets/img/intro-1.jpg' + IMG_V, pos: 'center 16%' },
      alt: '黒いカッ（韓国の伝統帽子）に色鮮やかな袖のチョゴリと玉色のトゥルマギを着て、金色の福袋を渡すヤンドサのカット'
    },
    nyang: {
      key: 'nyang',
      name: 'ニャンドサ',
      short: 'ニャン',
      portraitWebp: 'assets/img/intro-f.webp' + IMG_V,
      portraitJpg: 'assets/img/intro-f.jpg' + IMG_V,
      faceWebp: 'assets/img/face-f.webp' + IMG_V,
      faceJpg: 'assets/img/face-f.jpg' + IMG_V,
      panel: { webp: 'assets/img/intro-f.webp' + IMG_V, jpg: 'assets/img/intro-f.jpg' + IMG_V, pos: 'center 16%' },
      alt: '編み髪に玉色のチョゴリと紺色のベジャを着て、腕組みをしたニャンドサのカット'
    }
  };

  function characterOf(who) { return CHARACTERS[who] || CHARACTERS.yang; }

  /* 표지·대표 표기용 듀오 정보 (성별 무관) */
  function tellerOf() {
    return {
      key: 'duo',
      name: 'ヤンドサ・ニャンドサ',
      short: 'ヤン・ニャン',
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
      no: 'CUT 01', label: 'お金が漏れる穴', who: 'yang',
      jpg: 'assets/img/cut-money-leak.jpg' + IMG_V, webp: 'assets/img/cut-money-leak.webp' + IMG_V,
      pos: 'center 34%',
      alt: '韓服姿のヤンドサが福袋の脇の穴を縫う場面 — お金が漏れる穴のカット'
    },
    contract: {
      no: 'CUT 02', label: '契約・書類', who: 'yang',
      jpg: 'assets/img/cut-contract.jpg' + IMG_V, webp: 'assets/img/cut-contract.webp' + IMG_V,
      pos: 'center 34%',
      alt: '韓服姿のヤンドサが契約書の巻物に赤い印を押す場面 — 2027年の契約・書類のカット'
    },
    realestate: {
      no: 'CUT 03', label: '不動産・立地', who: 'yang',
      jpg: 'assets/img/cut-realestate.jpg' + IMG_V, webp: 'assets/img/cut-realestate.webp' + IMG_V,
      pos: 'center 34%',
      alt: '韓服姿のヤンドサが瓦屋根の家の模型のそばで金色の鍵を持つ場面 — 不動産・立地のカット'
    },
    strength: {
      no: 'CUT 04', label: '力のバランス', who: 'nyang',
      jpg: 'assets/img/cut-strength.jpg' + IMG_V, webp: 'assets/img/cut-strength.webp' + IMG_V,
      pos: 'center 30%',
      alt: '韓服姿のニャンドサが福袋と四柱推命の本を天秤にのせてバランスを見る場面 — 身強・身弱と用神のカット'
    },
    structure: {
      no: 'CUT 05', label: '性格の骨格', who: 'nyang',
      jpg: 'assets/img/cut-structure.jpg' + IMG_V, webp: 'assets/img/cut-structure.webp' + IMG_V,
      pos: 'center 26%',
      alt: '韓服姿のニャンドサが四つの柱のブロックを積み上げる場面 — 格局と四柱推命の構造のカット'
    },
    pillars: {
      no: 'CUT 06', label: '人生の四つの区間', who: 'nyang',
      jpg: 'assets/img/cut-pillars.jpg' + IMG_V, webp: 'assets/img/cut-pillars.webp' + IMG_V,
      pos: 'center 32%',
      alt: '韓服姿のニャンドサが四柱推命の巻物を広げて指し示す場面 — 年柱・月柱・日柱・時柱の四柱のカット'
    },
    clash: {
      no: 'CUT 07', label: 'ぶつかり、結びつく場所', who: 'nyang',
      jpg: 'assets/img/cut-clash.jpg' + IMG_V, webp: 'assets/img/cut-clash.webp' + IMG_V,
      pos: 'center 30%',
      alt: '韓服姿のヤンドサとニャンドサが軽くぶつかって星が散る場面 — 合・沖・刑・破・害と神殺のカット'
    },
    daeun: {
      no: 'CUT 08', label: '10年の流れ', who: 'nyang',
      jpg: 'assets/img/cut-daeun.jpg' + IMG_V, webp: 'assets/img/cut-daeun.webp' + IMG_V,
      pos: 'center 30%',
      alt: '韓服姿のニャンドサが季節の描かれた丸い暦の車輪を回す場面 — 10年の大運のカット'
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
    try { return JA.t(rep.dayMaster.name) + '・' + JA.t(rep.ilju.title); } catch (e) { return 'あなたの四柱推命'; }
  }

  /* ---------- 양도사 말풍선 (돈복) ---------- */

  /* ① 돈 새는 구멍 */
  function leakLine(rep) {
    var leak = firstLeak(rep);
    var head = leak ? b(JA.t(leak)) : 'あなたの四柱推命に刻まれた場所';
    return '福袋が漏れる場所はここだよ。' + head + '。' +
      '稼げないからじゃないよ。塞ぐ順番を知らないだけ。一つずつ縫えば、福は残るものだよ。';
  }

  /* ② 계약·문서 */
  function contractLine(rep) {
    var best = bestMonth(rep);
    var def = defendMonth(rep);
    var when = best ? b(best + '月') : b('攻めの区間');
    var hold = def ? b(def + '月') : b('守りの区間');
    return 'サインは' + when + 'まで待ってね。' +
      hold + 'には大きな支払いも後回しに。あなたの四柱推命は、焦って判を押すたびに福が漏れてきたんだよ。';
  }

  /* ③ 부동산·입지 */
  function estateLine(rep) {
    var yong = yongEl(rep);
    var dir = yongDir(rep);
    var where = yong ? b(elHan(yong, rep.yongsin && rep.yongsin.yongHan) + 'の気') : 'あなたに足りない気';
    var to = dir ? b(JA.t(dir)) : 'その方位';
    return '家は' + where + 'の側だよ。' + to + 'に位置する家が、あなたのお金を漏らしにくいんだ。' +
      '反対側で大きく構えると、引っ越して数か月で後悔するから、まず方位を確認してね。';
  }

  /* ④ 2인 돈궁합 */
  function gunghapLine(res) {
    var weak = '';
    try { weak = res.prescription.weakestName || ''; } catch (e) { weak = ''; }
    var axis = weak ? b(JA.t(weak)) : 'いちばん弱い軸';
    return '二人の福袋は' + axis + 'から漏れるよ。その軸だけは、担当を一人に決めてね。' +
      '誰が最終サインをする人か決めることから始めよう。';
  }

  /* ⑤ PDF 표지 풀쿼트 */
  function coverQuote(rep) {
    var ilju = iljuName(rep);
    var leak = firstLeak(rep);
    var tail = leak ? esc(JA.t(leak)) + 'から塞ぐこと' : '漏れる場所から塞ぐこと';
    return '「' + esc(ilju) + '。稼いでも空っぽの口座は、運じゃないよ。2027年は' + tail + '。」';
  }

  /* ---------- 냥도사 말풍선 (현실 체크) ---------- */

  /* ⑥ 힘의 균형 — 신강/신약 · 용신희신기신 */
  function strengthLine(rep) {
    var st = rep.strength, ys = rep.yongsin;
    var my = b(JA.strength(st.label) + ' ' + st.ratio + '%');
    var yongWord = elHan(ys.yongEl, ys.yongHan) + (ys.huiEl ? '・' + elHan(ys.huiEl, ys.huiHan) : '');
    var yong = b(yongWord);
    var gi = b(elHan(ys.giEl, ys.giHan));
    var dir = (ys.rx && ys.rx.dir) ? JA.t(ys.rx.dir) : '';
    var bent = st.label === '신강'
      ? '押し進める力は余っている。問題は、その力がどこへ漏れるか'
      : st.label === '신약'
        ? '押し進める力はある。でも一人で押すと途中で折れる'
        : '大きくは傾いていない。どこに使うかで盤面が分かれる';
    return 'あなたの力は' + my + '。' + bent + '。' +
      '補う側は' + yong + '、減らす側は' + gi + '。' +
      (dir ? '現実は' + b(dir) + 'の人・場所で力が満ちる構造。' : 'その気の側へ、人と場所を移しな。');
  }

  /* ⑦ 성격의 뼈대 — 격국 · 사주 핵심 구조 */
  function structureLine(rep) {
    var wg = rep.wonguk || {};
    var gk = wg.gyeok || {};
    var pat = (wg.patterns && wg.patterns[0]) || null;
    var name = b(gk.name ? JA.gyeok(gk.name) : 'あなたの格局');
    var patName = pat ? b(JA.t(pat.name)) : '';
    var patHead = pat && pat.head ? esc(JA.t(pat.head)) : '';
    return 'あなたの骨格は' + name + (gk.ss ? '、月支の気は' + b(JA.tenGod(gk.ss)) : '') + '。' +
      (pat ? '構造は' + patName + '・' + patHead + '。' : '') +
      'この構造どおりに動けばお金が集まる。逆に進めば、同じ場所から漏れ続ける。決める前に思い出して。';
  }

  /* ⑧ 인생 네 구간 — 년주·월주·일주·시주 */
  function pillarsLine(rep) {
    var wg = rep.wonguk || {};
    var rows = wg.rows || [];
    var age = (rep.daeun && rep.daeun.age) || 0;
    var AREA = { year: '初年', month: '青年', day: '中年', hour: '晩年' };
    var nowKey = age <= 15 ? 'year' : age <= 30 ? 'month' : age <= 45 ? 'day' : 'hour';
    var parts = [], nowRow = null, gm = [];
    rows.forEach(function (r) {
      parts.push(AREA[r.key] + ' ' + b(r.unsung ? JA.unsung(r.unsung.name) : JA.tenGod(r.jiSS)));
      if (r.key === nowKey) nowRow = r;
      if (r.gongmang) gm.push(AREA[r.key]);
    });
    var flow = parts.join(' · ');
    var nowName = '';
    var nowDesc = '';
    var nowKey2 = '';
    if (nowRow) {
      nowName = nowRow.unsung ? nowRow.unsung.name : nowRow.jiSS;
      nowDesc = JA.t(unsungShort(nowName));
      nowKey2 = AREA[nowRow.key] + '（' + JA.pos(nowRow.label) + '）';
    }
    var nowDisp = nowRow
      ? (nowRow.unsung ? JA.unsung(nowName) : JA.tenGod(nowName)) : '';
    var now = nowRow
      ? '今は' + b(nowKey2) + 'の場所、' + b(nowDisp) + (nowDesc ? ' — ' + nowDesc : '')
      : '今立っている場所から見な';
    var gmLine = gm.length
      ? b(gm.join('・')) + 'は空亡。そこで得ようとすると空っぽになる。'
      : '';
    var nowAdvice = !nowRow ? '今立っている場所から見な。' :
      nowRow.key === 'year' ? 'この区間で身についた習慣が、一生ついてくる。' :
      nowRow.key === 'month' ? 'この区間で稼いでこそ、次の場所へ進める。' :
      nowRow.key === 'day' ? 'お金も関係も、ここで盤面が決まる。' :
      'ここで残したものが、評判として残る。';
    return flow + '。' + now + '。' + nowAdvice + (gmLine ? ' ' + gmLine : '');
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
    var REL_JA = { '충': '沖', '형': '刑', '파': '破', '해': '害' };
    var detail = [];
    ['충', '형', '파', '해'].forEach(function (t) { if (cnt[t]) detail.push(REL_JA[t] + ' ' + cnt[t]); });
    var stick = cnt['합'];
    var brk = cnt['충'] + cnt['형'] + cnt['파'] + cnt['해'];
    var head = '結びつく場所 ' + b(stick ? '合 ' + stick : 'なし') +
      '・ぶつかる場所 ' + b(brk ? detail.join('・') : 'なし');
    var pair = hit ? JA.pos(hit.a) + (hit.b ? '-' + JA.pos(hit.b) : '') : '';
    var where = hit
      ? b(pair) + 'が' + b(JA.relation(hit.name, hit.type)) + 'でぶつかる'
      : (stick ? '大きくぶつかる場所はなく、' + b('合') + 'だけで結ばれている' : '大きくぶつかる場所も、結ばれる場所もない');
    var good = [], warn = [];
    sinsal.forEach(function (s) {
      if (s.kind === 'good') good.push(s.name);
      else if (s.kind === 'caution') warn.push(s.name);
    });
    var noble = good.length
      ? '貴人は' + b(good.slice(0, 2).map(function (n) { return JA.sinsal(n); }).join('・'))
      : '貴人は命式にない。人で補うしかない';
    var care = warn.length
      ? '、注意する星は' + b(warn.slice(0, 2).map(function (n) { return JA.sinsal(n); }).join('・')) : '';
    var advice = hit
      ? (warn.length ? 'その星がかかる月は、書類と言葉を二度見な。' : 'ぶつかる場所では、感情じゃなく書類を先に出しな。')
      : (stick ? '結びつく場所を先に使いな。' : 'あっさりした命式。自分で作った盤面で勝負しな。');
    return head + '。' + where + '。' + noble + care + '。' + advice;
  }

  /* ⑩ 10년의 흐름 — 현재 대운과 다음 대운 */
  function daeunLine(rep) {
    var d = rep.daeun;
    var cur = d.current || {};
    var list = d.list || [];
    var next = list[d.currentIndex + 1] || null;
    var span = (cur.startAge != null ? cur.startAge + '–' + cur.endAge + '歳' : '');
    var toneWord = cur.tone === 'good' ? '力がのる' : cur.tone === 'bad' ? '守るべき' : 'あっさりした';
    var ssWord = JA.tenGod(cur.ganSS || '') +
      (cur.jiSS && cur.jiSS !== cur.ganSS ? '・' + JA.tenGod(cur.jiSS) : '');
    var curLine = b(cur.label ? JA.pillar(cur.label) : '今') + 'の大運' + (span ? '、' + span : '') + '。' +
      b(ssWord) + 'が敷かれた、' + toneWord + '10年';
    var nextLine = next
      ? '次は' + b(JA.pillar(next.label)) + '（' + next.startAge + '–' + next.endAge + '歳）、' +
        b(JA.tenGod(next.ganSS) + '・' + JA.tenGod(next.jiSS)) + 'の大運'
      : 'この大運が最後の区間';
    if (d.upcoming) {
      return 'まだ最初の運が開く前。' + b(list[0] ? JA.pillar(list[0].label) : '最初の大運') + 'から10年が変わる。' +
        '今は準備の区間。その10年に何を持って入るかがすべて。';
    }
    var adv = cur.tone === 'bad' ? '今は守るとき。漏れるものから塞ぎな。'
      : cur.tone === 'good' ? '今稼いで、次へ渡しな。'
      : '今残したものが、次の盤面になる。';
    return curLine + '。' + nextLine + '。' + adv;
  }

  /* ---------- 티저에 띄울 한마디 ---------- */
  function teaserFaceLine() {
    return 'ヤンドサ・ニャンドサ・読み解き中';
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
