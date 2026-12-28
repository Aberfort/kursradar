import { NextResponse, type NextRequest } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

const intlMiddleware = createMiddleware(routing);

export default function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 308 Permanent Redirect на нижній регістр та без фінального слеша (/KYIV/usd/ -> /kyiv/usd)
  const normalizedCase = pathname.toLowerCase();
  const strippedSlash =
    normalizedCase.length > 1 && normalizedCase.endsWith('/')
      ? normalizedCase.replace(/\/+$/, '')
      : normalizedCase;

  // 308 Permanent Redirect для дефолтного /uk та неактивних /ru, /en префіксів на канонічні URL без префікса
  const localePrefixMatch = strippedSlash.match(/^\/(uk|ru|en)(\/.*)?$/);
  if (localePrefixMatch) {
    const url = request.nextUrl.clone();
    url.pathname = localePrefixMatch[2] || '/';
    return NextResponse.redirect(url, 308);
  }

  if (pathname !== strippedSlash) {
    const url = request.nextUrl.clone();
    url.pathname = strippedSlash;
    return NextResponse.redirect(url, 308);
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: [
    '/((?!api|embed|kr-ops-b484c3bce781|news-og|_next|_vercel|opengraph-image|twitter-image|.*\\..*).*)',
  ],
};
