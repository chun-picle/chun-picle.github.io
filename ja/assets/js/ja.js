/* ============================================================
 * 月霊四柱（ウォルリョン）日本語表示ヘルパー (ja.js)
 *  - 計算コア(saju-core.js)は韓国語識別子を返すため、表示時にここで変換する。
 *  - 内部キー・比較用の韓国語文字列はそのまま残し、画面に出す値だけ変換すること。
 * ============================================================ */
(function (root) {
  'use strict';

  var STEM = { 갑: '甲', 을: '乙', 병: '丙', 정: '丁', 무: '戊', 기: '己', 경: '庚', 신: '辛', 임: '壬', 계: '癸' };
  var BRANCH = { 자: '子', 축: '丑', 인: '寅', 묘: '卯', 진: '辰', 사: '巳', 오: '午', 미: '未', 신: '申', 유: '酉', 술: '戌', 해: '亥' };
  var EL = { 목: '木', 화: '火', 토: '土', 금: '金', 수: '水' };
  var EL_YOMI = { 목: '木（もく）', 화: '火（か）', 토: '土（ど）', 금: '金（ごん）', 수: '水（すい）' };
  var ANIMAL = {
    쥐: 'ねずみ', 소: 'うし', 호랑이: 'とら', 토끼: 'うさぎ', 용: 'たつ', 뱀: 'へび',
    말: 'うま', 양: 'ひつじ', 원숭이: 'さる', 닭: 'とり', 개: 'いぬ', 돼지: 'いのしし'
  };
  var TENGOD = {
    비견: '比肩', 겁재: '劫財', 식신: '食神', 상관: '傷官', 편재: '偏財', 정재: '正財',
    편관: '偏官', 정관: '正官', 편인: '偏印', 정인: '正印',
    비겁: '比劫', 식상: '食傷', 재성: '財星', 관성: '官星', 인성: '印星', 일간: '日干'
  };
  var UNSUNG = {
    장생: '長生', 목욕: '沐浴', 관대: '冠帯', 임관: '臨官', 제왕: '帝旺', 쇠: '衰',
    병: '病', 사: '死', 묘: '墓', 절: '絶', 태: '胎', 양: '養'
  };
  var STRENGTH = { 태강: '太強', 신강: '身強', 중화: '中和', 신약: '身弱', 태약: '太弱' };
  var GYEOK = {
    정관격: '正官格', 편관격: '偏官格', 정재격: '正財格', 편재격: '偏財格',
    식신격: '食神格', 상관격: '傷官格', 정인격: '正印格', 편인격: '偏印格',
    건록격: '建禄格', 양인격: '羊刃格'
  };
  var POS = {
    년주: '年柱', 월주: '月柱', 일주: '日柱', 시주: '時柱',
    년간: '年干', 년지: '年支', 월간: '月干', 월지: '月支',
    일간: '日干', 일지: '日支', 시간: '時干', 시지: '時支'
  };
  var SINSAL = {
    천을귀인: '天乙貴人', 문창귀인: '文昌貴人', 학당귀인: '学堂貴人',
    천덕귀인: '天徳貴人', 월덕귀인: '月徳貴人', 도화살: '桃花殺',
    역마살: '駅馬殺', 화개살: '華蓋殺', 양인살: '羊刃殺', 홍염살: '紅艶殺',
    괴강살: '魁罡殺', 백호살: '白虎殺', 백호대살: '白虎大殺', 원진살: '怨嗔殺', 공망: '空亡'
  };

  function pick(map, v) {
    return (v != null && Object.prototype.hasOwnProperty.call(map, v)) ? map[v] : v;
  }

  /* 旧字体・韓国式漢字を日本語表記へ寄せる */
  function kanji(s) {
    if (typeof s !== 'string') return s;
    return s.replace(/學/g, '学').replace(/驛/g, '駅').replace(/帶/g, '帯')
      .replace(/德/g, '徳').replace(/祿/g, '禄').replace(/艷/g, '艶');
  }

  /* 干支名 '갑자' → '甲子' */
  function pillar(name) {
    if (typeof name !== 'string' || name.length < 2) return name;
    return pick(STEM, name.charAt(0)) + pick(BRANCH, name.charAt(1)) + name.slice(2);
  }

  /* 月名 '인월' → '寅月' */
  function monthName(name) {
    if (typeof name !== 'string' || name.length < 2) return name;
    return pick(BRANCH, name.charAt(0)) + '月';
  }

  /* 合・沖・刑・破・害・怨嗔などの関係名を変換する。
     type が '천간합'/'천간충' のとき先頭2字は天干として扱う。 */
  function relation(name, type) {
    if (typeof name !== 'string') return name;
    var s = name.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
    s = s.replace(/반합/g, '半合').replace(/자형/g, '自刑').replace(/원진/g, '怨嗔');
    var isStem = type && type.indexOf('천간') === 0;
    var out = '';
    var stemCount = 0;
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (ch === '합') { out += '合'; continue; }
      if (ch === '충') { out += '沖'; continue; }
      if (ch === '형') { out += '刑'; continue; }
      if (ch === '파') { out += '破'; continue; }
      /* '해'는 지지 亥와 관계 害가 동음이다. 관계명은 '…해'로 끝나고
         단독 타입명도 '해' 하나뿐이므로, 말미의 해만 害로 본다.
         (인해합목→寅亥合木, 사해충→巳亥沖, 신해해→申亥害) */
      if (ch === '해') { out += (i === s.length - 1) ? '害' : '亥'; continue; }
      if (ch === '국') { out += '局'; continue; }
      if (ch === '방') { out += '方'; continue; }
      if (EL[ch] && (s.charAt(i - 1) === '합' || s.indexOf('局') >= 0 || s.indexOf('方') >= 0 || i === s.length - 1)) {
        /* 合化・局・方の五行は最後に来ることが多い */
        if (i === s.length - 1 || s.charAt(i + 1) === ' ' || s.charAt(i + 1) === '局' || s.charAt(i + 1) === '方') {
          out += EL[ch]; continue;
        }
      }
      if (isStem && stemCount < 2 && STEM[ch]) { out += STEM[ch]; stemCount++; continue; }
      if (BRANCH[ch]) { out += BRANCH[ch]; continue; }
      if (STEM[ch]) { out += STEM[ch]; continue; }
      if (EL[ch]) { out += EL[ch]; continue; }
      out += ch;
    }
    return out;
  }

  /* 複合語辞書による安全網。翻訳済み日本語文に混ざった韓国語術語だけを置換する。
     単漢字の五行・干支は曖昧なため対象外（個別ヘルパーを使うこと）。 */
  var TERMS = {};
  [TENGOD, UNSUNG, STRENGTH, GYEOK, POS, SINSAL].forEach(function (m) {
    Object.keys(m).forEach(function (k) { if (k.length >= 2) TERMS[k] = m[k]; });
  });
  TERMS['대운'] = '大運';
  TERMS['세운'] = '歳運';
  TERMS['용신'] = '用神';
  TERMS['희신'] = '喜神';
  TERMS['기신'] = '忌神';
  TERMS['원국'] = '命式';
  TERMS['명식'] = '命式';
  TERMS['사주'] = '四柱推命';
  TERMS['양도사'] = 'ヤンドサ';
  TERMS['냥도사'] = 'ニャンドサ';
  TERMS['순행'] = '順行';
  TERMS['역행'] = '逆行';
  var TERM_KEYS = Object.keys(TERMS).sort(function (a, b) { return b.length - a.length; });

  function t(s) {
    if (typeof s !== 'string') return s;
    var out = s;
    TERM_KEYS.forEach(function (k) {
      if (out.indexOf(k) >= 0) out = out.split(k).join(TERMS[k]);
    });
    return kanji(out);
  }

  var API = {
    stem: function (v) { return pick(STEM, v); },
    branch: function (v) { return pick(BRANCH, v); },
    el: function (v) { return pick(EL, v); },
    elYomi: function (v) { return pick(EL_YOMI, v); },
    animal: function (v) { return pick(ANIMAL, v); },
    tenGod: function (v) { return pick(TENGOD, v); },
    unsung: function (v) { return pick(UNSUNG, v); },
    strength: function (v) { return pick(STRENGTH, v); },
    gyeok: function (v) { return pick(GYEOK, v); },
    pos: function (v) { return pick(POS, v); },
    sinsal: function (v) { return pick(SINSAL, v); },
    kanji: kanji,
    pillar: pillar,
    monthName: monthName,
    relation: relation,
    t: t,
    maps: { STEM: STEM, BRANCH: BRANCH, EL: EL, ANIMAL: ANIMAL, TENGOD: TENGOD, UNSUNG: UNSUNG, STRENGTH: STRENGTH, GYEOK: GYEOK, POS: POS, SINSAL: SINSAL }
  };

  root.WolryeongJA = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
