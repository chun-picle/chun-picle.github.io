export default function middleware(request) {
  const host = request.headers.get('host') || '';
  if (host.endsWith('.vercel.app')) {
    const url = new URL(request.url);
    url.protocol = 'https:';
    url.host = 'wolryeong-saju.com';
    return Response.redirect(url.toString(), 308);
  }
}
export const config = { matcher: '/:path*' };
