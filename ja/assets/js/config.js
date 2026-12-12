/* ============================================================
 * 월령 · 설정 파일  (여기 한 줄만 바꾸면 결제 창구가 바뀝니다)
 * ============================================================ */
var CONFIG = {
  /* 브랜드 */
  brand: '月霊四柱',
  brandHan: 'ウォルリョン',
  tagline: '韓国発・お金に強い四柱推命',

  /* ---- 유료 모델 (일본판, 2026-12-12) ----
     freeOpen: false → Gumroad 결제·라이선스 키 검증 잠금 흐름을 켠다.
                       무료: 命式・五行・日柱の性格・2027年総運・今月の金運吉日プレビュー。
                       有料(¥990): 365日金運カレンダー(.ics)・深掘りレポート全体・PDF・2人のお金の相性全体。
     true로 바꾸면 결제 없이 전체를 여는 무료 오픈 모드 (한국판 방식, 일본판은 사용 안 함). */
  freeOpen: false,

  /* ---- 수금 창구 (여기에 링크를 붙여넣으면 바로 활성화) ---- */
  /* 기본 창구: Gumroad (카드·애플페이). 구매 즉시 라이선스 키를 발급하고,
     사이트는 그 키를 Gumroad에 검증해 리포트를 엽니다. */
  gumroadUrl: 'https://chuniverse61.gumroad.com/l/rdrisk',
  gumroadProductId: 'l1Jy75QT2uM6xT4t5TnjiA==',

  /* 보조 창구 (비워두면 화면에서 숨김) */
  tossUrl: '',        // ← 토스 송금 링크 (예: https://toss.me/아이디)
  kakaoUrl: '',       // ← 카카오페이 송금 링크 (예: https://qr.kakaopay.com/XXXXXXXX)
  payNote: '決済後にメールで受け取ったライセンスキーを入力すれば、この端末でずっと閲覧できます。',

  /* Gumroad 라이선스 검증 */
  gumroadVerifyUrl: 'https://api.gumroad.com/v2/licenses/verify',
  gumroadTimeoutMs: 15000,

  /* 가격 (2026-11-24부터 정가 9,900원 → 50% 할인 4,900원) */
  price: 990,
  priceLabel: '¥990',
  originalPrice: 1980,          // 정가 (취소선으로 함께 표시)
  originalPriceLabel: '¥1,980',
  discountPercent: 50,
  discountLabel: '50%OFF',
  anchorLabel: 'ランチ1回分',

  /* ---- 잠금 해제 코드 ---- */
  /* 데모 코드·사전 발급 코드는 두지 않습니다. Gumroad 라이선스 키만 인정합니다.
     (누구나 아는 코드로 무료 열람되는 구멍을 막기 위해 비워 둡니다.) */
  demoCode: '',
  accessCodes: [],             // 판매한 코드를 여기에 추가할 때만 사용 (쉼표로 구분)
  maxCodeUses: 3,              // 라이선스 키 1개당 최대 인증 횟수 (남용 방지)

  /* ---- 계산 옵션 ---- */
  applyKoreanDST: true,        // 1987~1988 서머타임 1시간 보정
  serviceYear: 2027,

  /* ---- 문의 (비워두면 화면에서 숨김) ---- */
  contactEmail: 'wolryeong.saju@gmail.com',   // 월령 문의 전용 메일
  businessInfo: '本サービスの有料販売は、海外プラットフォームGumroadを通じて行われます。決済・返金等の販売条件はGumroadの規約に従うため、特定商取引法に基づく表記は掲載しておりません。お問い合わせは上記のメールアドレスまでご連絡ください。'  // 상호·대표·사업자등록번호·통신판매업 신고번호
};

if (typeof window !== 'undefined') { window.CONFIG = CONFIG; }
if (typeof module !== 'undefined' && module.exports) { module.exports = CONFIG; }
