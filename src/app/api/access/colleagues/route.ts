import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySessionToken, COOKIE_NAME } from '@/lib/session';
import {
  accessDb,
  isSeparateAccessDbConfigured,
  ensureOwnerAccessRecord,
  logAccessEvent,
  parseAllowedModules,
} from '@/lib/access-db';
import { DEFAULT_OWNER_EMAIL, hashPassword } from '@/lib/auth';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

async function getAuthorizedActor() {
  const token = cookies().get(COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await verifySessionToken(token);
  if (!session) return null;
  if (session.role !== 'OWNER' && session.role !== 'ADMIN') return null;
  return session;
}

export async function GET() {
  try {
    const actor = await getAuthorizedActor();
    if (!actor) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await ensureOwnerAccessRecord(DEFAULT_OWNER_EMAIL);

    const [colleagues, auditLogs] = await Promise.all([
      accessDb.colleagueAccess.findMany({
        orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
      }),
      accessDb.accessAuditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
    ]);

    return NextResponse.json({
      success: true,
      separateDbActive: isSeparateAccessDbConfigured,
      googleOAuthConfigured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      colleagues: colleagues.map((c) => ({
        ...c,
        allowedModulesList: parseAllowedModules(c.allowedModules, c.role),
      })),
      auditLogs,
    });
  } catch (error: any) {
    console.error('GET /api/access/colleagues error:', error);
    return NextResponse.json({ error: error.message || 'Failed to load access registry' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await getAuthorizedActor();
    if (!actor) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const email = (body.email || '').trim().toLowerCase();
    const name = (body.name || '').trim();

    if (!email || !name) {
      return NextResponse.json({ error: 'Colleague name and email are required.' }, { status: 400 });
    }

    const existing = await accessDb.colleagueAccess.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: 'A colleague with this email already exists in the access database.' }, { status: 409 });
    }

    const role = body.role || 'PRODUCTION';
    const allowedModules = Array.isArray(body.allowedModules) && body.allowedModules.length > 0
      ? body.allowedModules
      : ['overview', 'manufacturing'];

    const colleague = await accessDb.colleagueAccess.create({
      data: {
        email,
        name,
        role,
        department: body.department || null,
        active: body.active !== undefined ? Boolean(body.active) : true,
        allowGoogleLogin: body.allowGoogleLogin !== undefined ? Boolean(body.allowGoogleLogin) : true,
        allowPasswordLogin: body.allowPasswordLogin !== undefined ? Boolean(body.allowPasswordLogin) : Boolean(body.password),
        allowedModules: JSON.stringify(allowedModules),
        canEdit: body.canEdit !== undefined ? Boolean(body.canEdit) : true,
        canDelete: body.canDelete !== undefined ? Boolean(body.canDelete) : false,
        canViewFinancials: body.canViewFinancials !== undefined ? Boolean(body.canViewFinancials) : false,
        notes: body.notes || null,
        invitedBy: actor.email,
      },
    });

    // Also sync User record if password was set or so colleague shows cleanly in BOS references
    const passwordHash = body.password ? hashPassword(String(body.password)) : undefined;
    await db.user.upsert({
      where: { email },
      create: {
        email,
        name,
        role,
        active: colleague.active,
        passwordHash: passwordHash || null,
      },
      update: {
        name,
        role,
        active: colleague.active,
        ...(passwordHash ? { passwordHash } : {}),
      },
    });

    await logAccessEvent({
      actorEmail: actor.email,
      targetEmail: email,
      action: 'GRANT_ACCESS',
      details: `Granted ${role} access (${allowedModules.join(', ')})`,
    });

    return NextResponse.json({
      success: true,
      colleague: {
        ...colleague,
        allowedModulesList: allowedModules,
      },
    });
  } catch (error: any) {
    console.error('POST /api/access/colleagues error:', error);
    return NextResponse.json({ error: error.message || 'Failed to add colleague' }, { status: 500 });
  }
}
