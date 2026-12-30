import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySessionToken, COOKIE_NAME } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  const cookieStore = cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (!token) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }

  const payload = await verifySessionToken(token);
  if (!payload) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }

  return NextResponse.json({
    authenticated: true,
    user: {
      id: payload.userId,
      name: payload.name,
      email: payload.email,
      role: payload.role,
      allowedModules: payload.allowedModules || (payload.role === 'OWNER' ? ['ALL'] : ['overview']),
      canEdit: payload.canEdit !== undefined ? payload.canEdit : true,
      canDelete: payload.canDelete !== undefined ? payload.canDelete : payload.role === 'OWNER',
      canViewFinancials: payload.canViewFinancials !== undefined ? payload.canViewFinancials : payload.role === 'OWNER',
      authProvider: payload.authProvider || 'PASSWORD',
    },
  });
}
