/* ============================================================
 * 월령 · 설정 파일  (여기 한 줄만 바꾸면 결제 창구가 바뀝니다)
 * ============================================================ */
var CONFIG = {
  /* 브랜드 */
  brand: '월령',
  brandHan: '月令',
  tagline: '절기로 읽는 사주 리포트',

  /* ---- 유료 모델 (한국판, 2026-12-19 00:00 유료 전환) ----
     freeOpen: false → 아래 Gumroad 결제·라이선스 키 검증·4,900원 잠금 흐름을 켠다.
                       무료: 사주팔자·오행 균형·일주 성격·2027년 총운 요약·궁합 총점/수익 시너지/좋은 달 1개.
                       유료(4,900원): 심층 리포트 전체·365일 재물운 캘린더(.ics)·PDF 소장본·2인 돈 궁합 전체.
     freeOpen: true  → 결제·라이선스 키 없이 1인 심층 리포트와 2인 궁합 리포트 전체를 연다(오픈 기념 모드).
     (무료로 되돌릴 때는 index.html 소개 문구·FAQ, terms.html 무료 기간 안내도 함께 정리한다.) */
  freeOpen: false,

  /* ---- 수금 창구 (여기에 링크를 붙여넣으면 바로 활성화) ---- */
  /* 기본 창구: Gumroad (카드·애플페이). 구매 즉시 라이선스 키를 발급하고,
     사이트는 그 키를 Gumroad에 검증해 리포트를 엽니다. */
  gumroadUrl: 'https://chuniverse61.gumroad.com/l/wolryeong-2027',
  gumroadProductId: '3eMAYhr_WKGgAd4-fUXXvA==',

  /* 보조 창구 (비워두면 화면에서 숨김) */
  tossUrl: '',        // ← 토스 송금 링크 (예: https://toss.me/아이디)
  kakaoUrl: '',       // ← 카카오페이 송금 링크 (예: https://qr.kakaopay.com/XXXXXXXX)
  payNote: '결제 후 메일로 받은 라이선스 키를 입력하면 이 기기에서 계속 열람할 수 있습니다.',

  /* Gumroad 라이선스 검증 */
  gumroadVerifyUrl: 'https://api.gumroad.com/v2/licenses/verify',
  gumroadTimeoutMs: 15000,

  /* 가격 (2026-11-24부터 정가 9,900원 → 50% 할인 4,900원) */
  price: 4900,
  priceLabel: '4,900원',
  originalPrice: 9900,          // 정가 (취소선으로 함께 표시)
  originalPriceLabel: '9,900원',
  discountPercent: 50,
  discountLabel: '50% 할인',
  anchorLabel: '커피 한 잔 값',

  /* ---- 잠금 해제 코드 ---- */
  /* 데모 코드·사전 발급 코드는 두지 않습니다. Gumroad 라이선스 키만 인정합니다.
     (누구나 아는 코드로 무료 열람되는 구멍을 막기 위해 비워 둡니다.) */
  demoCode: '',
  accessCodes: [],             // 판매한 코드를 여기에 추가할 때만 사용 (쉼표로 구분)
  maxCodeUses: 1,              // 라이선스 키 1개당 최대 인증 횟수 (남용 방지)

  /* ---- 계산 옵션 ---- */
  applyKoreanDST: true,        // 1987~1988 서머타임 1시간 보정
  serviceYear: 2027,

  /* ---- 문의 (비워두면 화면에서 숨김) ---- */
  contactEmail: 'wolryeong.saju@gmail.com',   // 월령 문의 전용 메일
  /* 사업자 정보는 비공개(개인정보 보호). 유료 결제는 해외 플랫폼 Gumroad를 통해 진행된다. */
  businessInfo: '본 서비스의 유료 결제는 해외 플랫폼 Gumroad를 통해 진행되며, 결제·환불 조건은 Gumroad 약관을 따릅니다.'
};

if (typeof window !== 'undefined') { window.CONFIG = CONFIG; }
if (typeof module !== 'undefined' && module.exports) { module.exports = CONFIG; }
