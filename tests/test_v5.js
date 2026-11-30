/* ============================================================
 * 월령 v5 검증 테스트 (tests/test_v5.js)
 * 실행: python3 tests/run_tests.py
 *
 *  - 성별 분기: 여성 사용자 → 남자 사주가, 남성 사용자 → 여자 사주가
 *  - 티저 문구가 성별에 따라 다른 목소리로 갈리고, 기본(성별 없음)은 v4 그대로
 *  - 본문 컷 말풍선이 계산값(돈 새는 구멍·계약 달·용신 방위·약한 축)을 실제로 담는다
 *  - PDF 소장용 문서가 매거진(표지·풀쿼트·컷) 구조로 조립되고 성별 표지가 갈린다
 * ============================================================ */
(function () {
  var out = [];
  var fail = 0;

  function check(label, actual, expected) {
    var ok = actual === expected;
    if (!ok) fail++;
    out.push((ok ? 'PASS' : 'FAIL') + ' | ' + label + ' | 기대 ' + expected + ' / 실제 ' + actual);
  }
  function ok(label, cond, detail) {
    if (!cond) fail++;
    out.push((cond ? 'PASS' : 'FAIL') + ' | ' + label + (detail && !cond ? ' | ' + detail : ''));
  }
  function has(label, text, needle) {
    var cond = String(text == null ? '' : text).indexOf(needle) >= 0;
    if (!cond) fail++;
    out.push((cond ? 'PASS' : 'FAIL') + ' | ' + label + (cond ? '' : ' | "' + needle + '" 없음 → ' + text));
  }

  var Cuts = (typeof WolryeongCuts !== 'undefined') ? WolryeongCuts : null;
  var Teller = (typeof WolryeongTeller !== 'undefined') ? WolryeongTeller : null;
  var F = (typeof WolryeongFunnel !== 'undefined') ? WolryeongFunnel : null;
  var PD = (typeof PrintDoc !== 'undefined') ? PrintDoc : null;

  ok('cuts.js 로드', !!Cuts);
  ok('teller.js 로드(헤드리스 안전)', !!Teller);
  ok('funnel.js 로드', !!F);

  /* ---------- 1. 사주가 성별 분기 ---------- */
  var tm = Cuts.tellerOf('m');   /* 남성 사용자 → 여자 사주가 */
  var tf = Cuts.tellerOf('f');   /* 여성 사용자 → 남자 사주가 */
  check('남성 사용자 → 여자 사주가', tm.name, '여자 사주가');
  check('여성 사용자 → 남자 사주가', tf.name, '남자 사주가');
  has('여자 사주가 그림', tm.portraitJpg, 'intro-f.jpg');
  has('남자 사주가 그림 1', tf.panel1.jpg, 'intro-1.jpg');
  has('남자 사주가 얼굴 아바타', tf.faceJpg, 'face-m.jpg');
  has('여자 사주가 얼굴 아바타', tm.faceJpg, 'face-f.jpg');
  has('남자 사주가 그림 2', tf.panel2.jpg, 'intro-2.jpg');
  check('성별 없으면 남자 사주가(기본)', Cuts.tellerOf(undefined).name, '남자 사주가');
  ok('인물 그림 파일 분리', tm.portraitJpg !== tf.portraitJpg);

  /* ---------- 2. 티저 문구 성별 분기 ---------- */
  var base = F.teaserLines({ year: 1995, ilju: '기축일주', least: '수', leastHan: '水', leastCount: 1, timeUnknown: false });
  check('기본(여성) 1줄 유지', base[0], '1995년생… 기축일주군.');
  check('기본(여성) 3줄 유지', base[2], '각오됐으면 잠깐만 기다려.');

  var fLine = F.teaserLines({ year: 1995, ilju: '기축일주', least: '수', leastHan: '水', leastCount: 1, timeUnknown: false, gender: 'm' });
  check('남성 3줄', fLine.length, 3);
  has('남성 티저 — 일주', fLine[0], '기축일주');
  has('남성 티저 — 부족한 오행', fLine[1], '수(水) 기운이 1개뿐');
  ok('남성 티저는 다른 목소리', fLine[0] !== base[0] && fLine[2] !== base[2], fLine.join(' / '));
  has('남성 티저 — 도발 유지', fLine[1], '돈이 어디서 새는지');
  check('남성·시간 미상', F.teaserLines({ year: 2001, ilju: '정미일주', timeUnknown: true, gender: 'm' })[2],
    '시각은 모른다니, 그만큼만 봐줄게.');
  ok('남성 티저에 undefined 없음', fLine.join(' ').indexOf('undefined') < 0);

  /* ---------- 3. 리포트 계산 → 컷 문구 ---------- */
  var NOW = new Date('2026-11-30T00:00:00Z');
  var coreF = SajuCore.compute({ year: 1990, month: 3, day: 25, hour: 15, minute: 30, gender: 'f', applyDST: false });
  var repF = Report.build(coreF, { now: NOW });
  var coreM = SajuCore.compute({ year: 1995, month: 8, day: 21, hour: 9, minute: 5, gender: 'm', applyDST: false });
  var repM = Report.build(coreM, { now: NOW });

  var leakM = Cuts.leakLine(repF, 'm');
  var leakF = Cuts.leakLine(repF, 'f');
  has('돈 새는 구멍 문구에 실제 구멍 제목', leakM, repF.leakFix.leaks[0].title);
  ok('성별에 따라 목소리가 다름', leakM !== leakF);

  var conM = Cuts.contractLine(repF, 'm');
  has('계약 문구에 가장 좋은 달', conM, repF.wealth.best.no + '월');
  var estF = Cuts.estateLine(repM, 'f');
  has('부동산 문구에 용신', estF, repM.yongsin.yongEl);
  has('부동산 문구에 방위', estF, repM.yongsin.rx.dir);

  ok('컷 문구에 undefined 없음',
    [leakM, leakF, conM, estF, Cuts.coverQuote(repF, 'm'), Cuts.coverQuote(repF, 'f')].join(' ').indexOf('undefined') < 0);

  /* ---------- 3-1. 본문 5개 파트 컷신 요약 ---------- */
  var NEW_CUTS = ['strength', 'structure', 'pillars', 'clash', 'daeun'];
  NEW_CUTS.forEach(function (k) {
    var c = Cuts.cutOf(k);
    ok('컷신 등록 ' + k, !!c && /assets\/img\/cut-.+\.jpg/.test(c.jpg) && !!c.webp && !!c.no && !!c.label, c ? c.jpg : 'none');
  });
  ok('컷신 8장(기존 1~3 + 신규 4~8)', Object.keys(Cuts.CUTS).length, '8');
  check('CUT 번호 1~8 중복 없음',
    Object.keys(Cuts.CUTS).map(function (k) { return Cuts.CUTS[k].no; }).sort().join(','),
    'CUT 01,CUT 02,CUT 03,CUT 04,CUT 05,CUT 06,CUT 07,CUT 08');

  var stLine = Cuts.strengthLine(repF, 'f');
  has('힘 요약에 신강·신약 퍼센트', stLine, repF.strength.label + ' ' + repF.strength.ratio + '%');
  has('힘 요약에 용신', stLine, repF.yongsin.yongEl);
  has('힘 요약에 기신', stLine, repF.yongsin.giEl);
  ok('힘 요약 성별 분기', stLine !== Cuts.strengthLine(repF, 'm'));

  var gkLine = Cuts.structureLine(repF, 'f');
  has('격국 요약에 격 이름', gkLine, repF.wonguk.gyeok.name);
  has('격국 요약에 핵심 구조', gkLine, repF.wonguk.patterns[0].name);
  ok('격국 요약 성별 분기', gkLine !== Cuts.structureLine(repF, 'm'));

  var plLine = Cuts.pillarsLine(repF, 'f');
  has('4대궁 요약에 현재 궁', plLine, '중년');
  has('4대궁 요약에 12운성', plLine, repF.wonguk.rows[2].unsung.name);
  ok('4대궁 요약 성별 분기', plLine !== Cuts.pillarsLine(repF, 'm'));

  var clLine = Cuts.clashLine(repM, 'm');
  has('합충 요약에 관계 개수', clLine, '붙는 자리');
  has('합충 요약에 귀인', clLine, '귀인은');
  ok('합충 요약 성별 분기', clLine !== Cuts.clashLine(repM, 'f'));

  var dnLine = Cuts.daeunLine(repM, 'm');
  has('대운 요약에 현재 대운 글자', dnLine, repM.daeun.current.label);
  has('대운 요약에 나이 구간', dnLine, repM.daeun.current.startAge + '–' + repM.daeun.current.endAge + '세');
  ok('대운 요약 성별 분기', dnLine !== Cuts.daeunLine(repM, 'f'));

  ok('신규 컷 문구에 undefined/NaN 없음',
    [stLine, gkLine, plLine, clLine, dnLine].join(' ').replace(/<[^>]+>/g, '').search(/undefined|NaN|\[object/) < 0);
  ok('신규 컷 문구는 두세 문장(요약)',
    [stLine, gkLine, plLine, clLine, dnLine].every(function (s) {
      var n = s.replace(/<[^>]+>/g, '').split(/\.\s/).length;
      return n >= 2 && n <= 4;
    }));

  /* 궁합 */
  var A = { year: 1990, month: 3, day: 25, hour: 15, minute: 30, timeUnknown: false, gender: 'm' };
  var B = { year: 1992, month: 8, day: 14, hour: 9, minute: 10, timeUnknown: false, gender: 'f' };
  var gh = Gunghap.fromBirth(A, B, 'lover');
  var ghLine = Cuts.gunghapLine(gh, 'f');
  has('궁합 문구에 약한 축', ghLine, gh.prescription.weakestName);
  ok('궁합 문구 성별 분기', ghLine !== Cuts.gunghapLine(gh, 'm'));

  /* ---------- 4. PDF 매거진 문서 ---------- */
  var cn = Concern.build(coreF, repF, 'startup');
  var cal = Calendar365.build(coreF, repF);
  var docF = PD.build({ core: coreF, rep: repF, concern: cn, cal: cal });
  var docM = PD.build({ core: coreM, rep: repM, concern: Concern.build(coreM, repM, 'all'), cal: Calendar365.build(coreM, repM) });

  ok('문서 생성', docF.length > 8000, docF.length + '자');
  has('매거진 마스트헤드', docF, 'PRIVATE WEALTH EDITION');
  has('표지 풀쿼트', docF, 'pd-cover-quote');
  has('표지 컷', docF, 'pd-cover-fig');
  has('말풍선 얼굴 아바타', docF, 'assets/img/face-m.jpg');
  has('여성 사용자 표지 = 남자 사주가', docF, 'assets/img/intro-1.jpg');
  has('남성 사용자 표지 = 여자 사주가', docM, 'assets/img/intro-f.jpg');
  has('명식표 유지', docF, '사주 명식표');
  has('맞춤 처방 유지', docF, '지금 고민 맞춤 처방');
  has('4대 영역 유지', docF, '4대 재물 영역');
  has('12개월 표', docF, '12개월');
  has('365일 요약', docF, '365일 재물운');
  has('돈 새는 구멍 쪽', docF, '돈 새는 구멍');
  has('인쇄 한 장 단위', docF, 'pd-sheet');
  has('중간 일러스트 컷', docF, 'CUT 01');
  ok('article 태그 균형', (docF.match(/<article/g) || []).length === (docF.match(/<\/article>/g) || []).length);
  ok('section 태그 균형', (docF.match(/<section/g) || []).length === (docF.match(/<\/section>/g) || []).length);
  ok('버튼·입력·스크립트 없음',
    docF.indexOf('<button') < 0 && docF.indexOf('<input') < 0 && docF.toLowerCase().indexOf('<script') < 0);
  ok('표지·본문 페이지 11장', (docF.match(/class="pd-sheet/g) || []).length === 11,
    String((docF.match(/class="pd-sheet/g) || []).length));
  ok('본문 컷 레일 7개(좌우 교대)', (docF.match(/class="pd-rail"/g) || []).length === 7,
    String((docF.match(/class="pd-rail"/g) || []).length));
  ok('레일 좌우 번갈아',
    (docF.match(/rail-left/g) || []).length === 3 && (docF.match(/rail-right/g) || []).length === 4,
    (docF.match(/rail-left/g) || []).length + 'L/' + (docF.match(/rail-right/g) || []).length + 'R');
  has('컷 레일 이미지(신규 5장 전부)', docF, 'cut-strength.jpg');
  has('CUT 05 성격의 뼈대', docF, 'CUT 05');
  has('CUT 06 인생 네 구간', docF, 'CUT 06');
  has('CUT 07 부딪히고 붙는 자리', docF, 'CUT 07');
  has('CUT 08 10년의 흐름', docF, 'CUT 08');
  has('PDF 격국 페이지', docF, '성격의 뼈대');
  has('PDF 4대 궁 페이지', docF, '인생 네 구간');
  has('PDF 합충·신살 페이지', docF, '부딪히고 붙는 자리');
  has('PDF 대운 페이지', docF, '10년의 흐름');
  has('PDF 레일 요약 말풍선', docF, '의 요약');
  ok('레일마다 이미지 1장',
    (docF.match(/class="pd-rail-fig"/g) || []).length === (docF.match(/class="pd-rail"/g) || []).length);
  ok('빈 입력은 빈 문자열', PD.build({}) === '');

  out.push(fail === 0 ? 'ALL PASS' : ('FAILED: ' + fail));

  var text = out.join('\n');
  if (typeof globalThis !== 'undefined') {
    globalThis.__v5Text = text;
    globalThis.__v5Fail = fail;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { fail: fail, text: text };
})();
