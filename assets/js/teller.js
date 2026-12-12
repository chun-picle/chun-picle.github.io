/* ============================================================
 * 월령 · 양도사·냥도사 화면 배선 (teller.js)
 *
 *  - 성별과 무관하게 양도사(돈복)와 냥도사(현실 체크)가 둘 다 등장한다.
 *  - 말풍선은 data-who="yang|nyang"으로 담당 캐릭터를 정한다.
 *  - 문구 자체는 cuts.js(순수 함수)가 만들고, 여기서는 DOM만 만진다.
 * ============================================================ */
(function (root) {
  'use strict';

  /* 헤드리스(테스트·빌드)에서는 document가 없다 — 로드만 되고 아무것도 하지 않게. */
  var doc = (typeof document !== 'undefined') ? document : null;
  var $ = function (id) { return doc ? doc.getElementById(id) : null; };
  var current = 'f';

  /* 인트로 웹툰 두 컷 — 양도사가 복을 건네고 냥도사가 현실을 짚는다 */
  var COPY = {
    panel1: {
      line: '“돈복 받으러 왔구나. 복주머니는 준비됐단다.”',
      sub: '“벌어도 벌어도 통장이 비는 이유, 네 사주에 다 적혀 있어.”'
    },
    panel2: {
      line: '“근데 각오는 됐어? 누구랑 결혼해야 돈이 붙는지도 보여.”',
      sub: '“생일만 내놔. 양도사가 복을 주고, 내가 현실을 봐줄게.”'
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
  function setFace(img, ch) {
    if (!img || !ch) return;
    var pic = img.parentNode;
    if (pic && pic.tagName === 'PICTURE') {
      var src = pic.querySelector('source');
      if (src) src.srcset = ch.faceWebp;
    }
    img.src = ch.faceJpg;
  }

  /* ---------- 웹툰 컷 두 장 (양도사 → 냥도사) ---------- */
  function applyWebtoon() {
    if (!Cuts()) return;
    var rows = [
      [1, Cuts().characterOf('yang'), COPY.panel1],
      [2, Cuts().characterOf('nyang'), COPY.panel2]
    ];
    rows.forEach(function (row) {
      var n = row[0], ch = row[1], copy = row[2];
      var src = $('wtSrc' + n), img = $('wtImg' + n);
      if (src) src.srcset = ch.panel.webp;
      if (img) {
        img.src = ch.panel.jpg;
        img.alt = ch.alt;
        img.style.objectPosition = ch.panel.pos;
      }
      setText('wtLine' + n, copy.line);
      setText('wtSub' + n, copy.sub);
    });
  }

  /* ---------- 얼굴·이름 (말풍선마다 담당 캐릭터) ---------- */
  function applyFaces() {
    if (!doc || !Cuts()) return;
    Array.prototype.forEach.call(doc.querySelectorAll('[data-teller-face]'), function (img) {
      var bubble = img.closest ? img.closest('[data-who]') : null;
      var who = bubble ? bubble.getAttribute('data-who') : 'yang';
      setFace(img, Cuts().characterOf(who));
    });
    Array.prototype.forEach.call(doc.querySelectorAll('[data-teller-name]'), function (n) {
      var bubble = n.closest ? n.closest('[data-who]') : null;
      var who = bubble ? bubble.getAttribute('data-who') : 'yang';
      n.textContent = Cuts().characterOf(who).name;
    });
    var face = $('teaserFace'), faceImg = $('teaserFaceImg');
    if (faceImg) faceImg.src = Cuts().characterOf('yang').faceJpg;
    if (face) face.hidden = false;
    setText('teaserK', Cuts().teaserFaceLine());
  }

  function apply(gender) {
    current = gender === 'm' ? 'm' : 'f';
    if (doc) {
      applyWebtoon();
      applyFaces();
      if (doc.documentElement) doc.documentElement.setAttribute('data-teller', 'duo');
    }
    return current;
  }

  /* ---------- 본문 컷 말풍선 ---------- */
  function fillSolo(rep) {
    if (!Cuts() || !rep) return;
    applyFaces();
    setHTML('cutLeakLine', Cuts().leakLine(rep));
    setHTML('cutContractLine', Cuts().contractLine(rep));
    setHTML('cutEstateLine', Cuts().estateLine(rep));
    /* 5개 파트 요약 컷신 — 컷과 말풍선만 읽어도 그 장의 결론이 잡히게 */
    setHTML('cutStrengthLine', Cuts().strengthLine(rep));
    setHTML('cutStructureLine', Cuts().structureLine(rep));
    setHTML('cutPillarsLine', Cuts().pillarsLine(rep));
    setHTML('cutClashLine', Cuts().clashLine(rep));
    setHTML('cutDaeunLine', Cuts().daeunLine(rep));
  }

  function fillGunghap(res) {
    if (!Cuts() || !res) return;
    applyFaces();
    setHTML('cutGunghapLine', Cuts().gunghapLine(res));
  }

  function prepareTeaser(gender) {
    if (gender) current = gender === 'm' ? 'm' : 'f';
    applyFaces();
  }

  var API = {
    apply: apply,
    fillSolo: fillSolo,
    fillGunghap: fillGunghap,
    prepareTeaser: prepareTeaser,
    gender: function () { return current; },
    copy: COPY
  };

  /* 첫 화면부터 듀오 — 웹툰 두 컷의 크롭·대사·얼굴을 한 번 맞춰 둔다 */
  if (doc) {
    try { apply('f'); } catch (e) {}
    /* app.js가 먼저 실행되므로, 기기에 저장된 리포트를 복원한 경우가 있다.
       그때는 app.js 시점에 teller가 아직 없어 말풍선이 빈 채로 남으므로 여기서 한 번 채운다. */
    try {
      var boot = root.__app && root.__app.state;
      if (boot && boot.report) { apply(boot.gender); fillSolo(boot.report); }
    } catch (e) {}
  }

  root.WolryeongTeller = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
