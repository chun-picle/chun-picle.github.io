/* ============================================================
 * 월령 · 사주가(四柱家) 화면 배선 (teller.js)
 *
 *  - 성별에 따라 웹툰 컷·티저 얼굴·본문 말풍선의 사주가를 갈아 끼운다.
 *      여성 사용자 → 남자 사주가(intro-1·intro-2)
 *      남성 사용자 → 여자 사주가(intro-f)
 *  - 문구 자체는 cuts.js(순수 함수)가 만들고, 여기서는 DOM만 만진다.
 * ============================================================ */
(function (root) {
  'use strict';

  /* 헤드리스(테스트·빌드)에서는 document가 없다 — 로드만 되고 아무것도 하지 않게. */
  var doc = (typeof document !== 'undefined') ? document : null;
  var $ = function (id) { return doc ? doc.getElementById(id) : null; };
  var current = 'f';

  var COPY = {
    f: {
      l1: '“호오… 또 돈 때문에 밤잠 설치는 영혼이 왔군.”',
      s1: '“벌어도 벌어도 통장이 비는 이유, 네 사주에 다 적혀 있는데.”',
      l2: '“누구랑 결혼해야 집을 사고, 언제 도장 찍어야 돈이 붙는지—”',
      s2: '“각오됐으면 생일만 내놔. 싹 다 까발려 줄게.”'
    },
    m: {
      l1: '“또 왔네. 돈 때문에 잠 못 드는 얼굴이야.”',
      s1: '“통장이 비는 이유, 부채가 아니라 여덟 글자에 적혀 있어.”',
      l2: '“결혼하면 돈이 붙을지, 동업하면 새는지 — 내가 사주로 봐줄게.”',
      s2: '“생일만 내놔. 겁먹지 말고.”'
    }
  };

  function Cuts() { return root.WolryeongCuts || null; }

  function setText(id, text) {
    var n = $(id);
    if (n && text != null) n.textContent = text;
  }

  /* 말풍선은 cuts.js가 escape한 뒤 <b>만 남긴 HTML이다 (데이터는 이미 이스케이프됨) */
  function setHTML(id, html) {
    var n = $(id);
    if (n && html != null) n.innerHTML = html;
  }

  /* 얼굴 아바타는 얼굴만 잘라 둔 face-*.jpg(200×200)를 쓴다 — 작은 원 안에서도 눈이 보이게 */
  function setFace(img, t) {
    if (!img) return;
    var pic = img.parentNode;
    if (pic && pic.tagName === 'PICTURE') {
      var src = pic.querySelector('source');
      if (src) src.srcset = t.portraitWebp;
    }
    img.src = t.faceJpg || t.portraitJpg;
  }

  /* ---------- 웹툰 컷 두 장 ---------- */
  function applyWebtoon(t) {
    var c = COPY[t.key] || COPY.f;
    [[1, t.panel1, c.l1, c.s1, t.alt1], [2, t.panel2, c.l2, c.s2, t.alt2]].forEach(function (row) {
      var n = row[0], panel = row[1];
      var src = $('wtSrc' + n), img = $('wtImg' + n);
      if (src && panel) src.srcset = panel.webp;
      if (img && panel) {
        img.src = panel.jpg;
        img.alt = row[4] || img.alt;
        img.style.objectPosition = panel.pos;
      }
      setText('wtLine' + n, row[2]);
      setText('wtSub' + n, row[3]);
    });
  }

  /* ---------- 얼굴·이름 (티저, 말풍선 공통) ---------- */
  function applyFaces(t) {
    if (doc) {
      Array.prototype.forEach.call(doc.querySelectorAll('[data-teller-face]'), function (img) { setFace(img, t); });
      Array.prototype.forEach.call(doc.querySelectorAll('[data-teller-name]'), function (n) {
        n.textContent = '월령 사주가 · ' + t.short;
      });
    }
    var face = $('teaserFace'), faceImg = $('teaserFaceImg');
    if (faceImg) faceImg.src = t.faceJpg || t.portraitJpg;
    if (face) face.hidden = false;
    setText('teaserK', (Cuts() ? Cuts().teaserFaceLine(t.key) : '命式 · 해독 중'));
  }

  function apply(gender) {
    current = gender === 'm' ? 'm' : 'f';
    var t = Cuts() ? Cuts().tellerOf(current) : null;
    if (!t) return current;
    if (doc) {
      applyWebtoon(t);
      applyFaces(t);
      if (doc.documentElement) doc.documentElement.setAttribute('data-teller', t.key);
    }
    return current;
  }

  /* ---------- 본문 컷 말풍선 ---------- */
  function fillSolo(rep) {
    if (!Cuts() || !rep) return;
    var t = Cuts().tellerOf(current);
    applyFaces(t);
    setHTML('cutLeakLine', Cuts().leakLine(rep, current));
    setHTML('cutContractLine', Cuts().contractLine(rep, current));
    setHTML('cutEstateLine', Cuts().estateLine(rep, current));
    /* 5개 파트 요약 컷신 — 컷과 말풍선만 읽어도 그 장의 결론이 잡히게 */
    setHTML('cutStrengthLine', Cuts().strengthLine(rep, current));
    setHTML('cutStructureLine', Cuts().structureLine(rep, current));
    setHTML('cutPillarsLine', Cuts().pillarsLine(rep, current));
    setHTML('cutClashLine', Cuts().clashLine(rep, current));
    setHTML('cutDaeunLine', Cuts().daeunLine(rep, current));
  }

  function fillGunghap(res) {
    if (!Cuts() || !res) return;
    applyFaces(Cuts().tellerOf(current));
    setHTML('cutGunghapLine', Cuts().gunghapLine(res, current));
  }

  function prepareTeaser(gender) {
    if (gender) current = gender === 'm' ? 'm' : 'f';
    var t = Cuts() ? Cuts().tellerOf(current) : null;
    if (t) applyFaces(t);
  }

  var API = {
    apply: apply,
    fillSolo: fillSolo,
    fillGunghap: fillGunghap,
    prepareTeaser: prepareTeaser,
    gender: function () { return current; },
    copy: COPY
  };

  /* 첫 화면은 여성 기준 사주가(남자) — 웹툰 두 컷의 크롭·대사·얼굴을 한 번 맞춰 둔다 */
  if (doc) {
    try { apply('f'); } catch (e) {}
  }

  root.WolryeongTeller = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
