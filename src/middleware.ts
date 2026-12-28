import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifySessionToken, COOKIE_NAME } from '@/lib/session';
import { isPathAllowed } from '@/lib/permissions';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Bypass Next.js internal files, static assets, and images
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/invoice') ||
    pathname.startsWith('/uploads') ||
    pathname === '/favicon.ico' ||
    pathname.endsWith('.png') ||
    pathname.endsWith('.jpg') ||
    pathname.endsWith('.svg') ||
    pathname.endsWith('.ico') ||
    pathname.endsWith('.webp')
  ) {
    return NextResponse.next();
  }

  // 2. Read session cookie
  const sessionCookie = request.cookies.get(COOKIE_NAME)?.value;
  let session = null;

  if (sessionCookie) {
    session = await verifySessionToken(sessionCookie);
  }

  const isLoginPage = pathname === '/login';

  // 3. If authenticated user tries to visit /login, redirect to dashboard
  if (session && isLoginPage) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  // 4. If unauthenticated user tries to visit protected route, redirect to /login
  if (!session && !isLoginPage) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
    }

    const loginUrl = new URL('/login', request.url);
    if (pathname !== '/') {
      loginUrl.searchParams.set('redirect', pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  // 5. Enforce Colleague Accessibility & Read-Only permissions
  if (session && !isLoginPage) {
    if (pathname.startsWith('/api/access')) {
      if (session.role !== 'OWNER' && session.role !== 'ADMIN') {
        return NextResponse.json(
          { error: 'Forbidden: Only Owner or Admin can manage colleague accessibility.' },
          { status: 403 }
        );
      }
    } else if (pathname.startsWith('/api/')) {
      const method = request.method.toUpperCase();
      if (
        ['POST', 'PATCH', 'PUT'].includes(method) &&
        session.role !== 'OWNER' &&
        session.canEdit === false
      ) {
        return NextResponse.json(
          { error: 'Forbidden: Your account has read-only access.' },
          { status: 403 }
        );
      }
      if (
        method === 'DELETE' &&
        session.role !== 'OWNER' &&
        session.canDelete === false
      ) {
        return NextResponse.json(
          { error: 'Forbidden: Your account does not have delete permission.' },
          { status: 403 }
        );
      }
    } else {
      // Page route authorization check
      if (!isPathAllowed(pathname, session.allowedModules, session.role)) {
        return NextResponse.redirect(new URL('/', request.url));
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
