/* 월령 — Vercel 엣지 미들웨어
 *
 * 1) *.vercel.app 호스트 → 대표 도메인(wolryeong-saju.com) 308 리다이렉트 (기존 동작 유지)
 * 2) 일본에서 온 방문자(x-vercel-ip-country = JP)가 첫 화면(/)에 오면 일본어판(/ja/)으로 307
 *    - 자산 파일·크롤러(Googlebot·Yeti·Bingbot 등)·초대 링크(?a=)·/ja/ 이하는 건드리지 않는다
 */

/* 크롤러/미리보기 봇 — SEO 색인과 링크 프리뷰가 한국어판을 그대로 보도록 리다이렉트 제외 */
const BOT_RE = /bot|crawler|spider|crawl|slurp|scrap|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|kakaotalk/i;

export default function middleware(request) {
  const url = new URL(request.url);
  const host = request.headers.get('host') || '';

  /* 1) 기존 도메인으로 먼저 정리 — 이후 판단은 대표 도메인 기준 */
  if (host.endsWith('.vercel.app')) {
    url.protocol = 'https:';
    url.host = 'wolryeong-saju.com';
    return Response.redirect(url.toString(), 308);
  }

  /* 2) 일본어판 자동 안내 — 첫 화면일 때만 */
  const path = url.pathname;
  const isTop = path === '/' || path === '/index.html';
  if (!isTop) return;

  const country = (request.headers.get('x-vercel-ip-country') || '').toUpperCase();
  if (country !== 'JP') return;

  const ua = request.headers.get('user-agent') || '';
  if (!ua || BOT_RE.test(ua)) return;

  /* 초대 링크(?a=…)는 보낸 사람이 보던 화면 그대로 열어야 하므로 넘기지 않는다 */
  if (/(^|[?&])a=/.test(url.search)) return;

  const target = new URL('/ja/', url.origin);
  target.search = url.search; /* utm 등 나머지 쿼리는 유지 */
  return Response.redirect(target.toString(), 307);
}

export const config = { matcher: '/:path*' };
