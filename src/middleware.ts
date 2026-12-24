import { NextResponse, type NextRequest } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

const intlMiddleware = createMiddleware(routing);

export default function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 308 Permanent Redirect на нижній регістр (/KYIV/usd -> /kyiv/usd)
  const lower = pathname.toLowerCase();
  if (pathname !== lower) {
    const url = request.nextUrl.clone();
    url.pathname = lower;
    return NextResponse.redirect(url, 308);
  }

  // 308 Permanent Redirect для неактивних мовних префіксів (/ru, /en -> /)
  const legacyLocaleMatch = lower.match(/^\/(ru|en)(\/.*)?$/);
  if (legacyLocaleMatch) {
    const url = request.nextUrl.clone();
    url.pathname = legacyLocaleMatch[2] || '/';
    return NextResponse.redirect(url, 308);
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: [
    '/((?!api|embed|kr-ops-b484c3bce781|news-og|_next|_vercel|opengraph-image|twitter-image|.*\\..*).*)',
  ],
};
