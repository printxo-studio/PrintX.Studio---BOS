import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySessionToken, COOKIE_NAME } from '@/lib/session';
import { accessDb, logAccessEvent, parseAllowedModules } from '@/lib/access-db';
import { DEFAULT_OWNER_EMAIL, hashPassword } from '@/lib/auth';
import { db } from '@/lib/db';

async function getAuthorizedActor() {
  const token = cookies().get(COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await verifySessionToken(token);
  if (!session) return null;
  if (session.role !== 'OWNER' && session.role !== 'ADMIN') return null;
  return session;
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const actor = await getAuthorizedActor();
    if (!actor) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const existing = await accessDb.colleagueAccess.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: 'Colleague record not found' }, { status: 404 });
    }

    const body = await request.json();

    // Protect Owner account from locking itself out
    const isOwnerAccount = existing.email === DEFAULT_OWNER_EMAIL || existing.role === 'OWNER';
    const nextActive = isOwnerAccount ? true : body.active !== undefined ? Boolean(body.active) : existing.active;
    const nextRole = isOwnerAccount ? 'OWNER' : body.role || existing.role;
    const nextModules = isOwnerAccount
      ? ['ALL']
      : Array.isArray(body.allowedModules)
      ? body.allowedModules
      : parseAllowedModules(existing.allowedModules, nextRole);

    const updated = await accessDb.colleagueAccess.update({
      where: { id: params.id },
      data: {
        name: body.name !== undefined ? body.name : existing.name,
        role: nextRole,
        department: body.department !== undefined ? body.department : existing.department,
        active: nextActive,
        allowGoogleLogin:
          body.allowGoogleLogin !== undefined ? Boolean(body.allowGoogleLogin) : existing.allowGoogleLogin,
        allowPasswordLogin:
          body.allowPasswordLogin !== undefined ? Boolean(body.allowPasswordLogin) : existing.allowPasswordLogin,
        allowedModules: JSON.stringify(nextModules),
        canEdit: isOwnerAccount ? true : body.canEdit !== undefined ? Boolean(body.canEdit) : existing.canEdit,
        canDelete: isOwnerAccount ? true : body.canDelete !== undefined ? Boolean(body.canDelete) : existing.canDelete,
        canViewFinancials: isOwnerAccount
          ? true
          : body.canViewFinancials !== undefined
          ? Boolean(body.canViewFinancials)
          : existing.canViewFinancials,
        notes: body.notes !== undefined ? body.notes : existing.notes,
      },
    });

    // Sync User status & optional password reset
    const passwordUpdate = body.password ? { passwordHash: hashPassword(String(body.password)) } : {};
    await db.user.updateMany({
      where: { email: existing.email },
      data: {
        name: updated.name,
        role: updated.role,
        active: updated.active,
        ...passwordUpdate,
      },
    });

    const action =
      body.active !== undefined && body.active !== existing.active
        ? updated.active
          ? 'RESTORE_ACCESS'
          : 'REVOKE_ACCESS'
        : 'UPDATE_PERMISSIONS';

    await logAccessEvent({
      actorEmail: actor.email,
      targetEmail: existing.email,
      action,
      details: `Role: ${updated.role}, Active: ${updated.active}, Google: ${updated.allowGoogleLogin}, Modules: ${nextModules.join(', ')}`,
    });

    return NextResponse.json({
      success: true,
      colleague: {
        ...updated,
        allowedModulesList: nextModules,
      },
    });
  } catch (error: any) {
    console.error('PATCH /api/access/colleagues/[id] error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update colleague' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const actor = await getAuthorizedActor();
    if (!actor) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const existing = await accessDb.colleagueAccess.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: 'Colleague record not found' }, { status: 404 });
    }

    if (existing.email === DEFAULT_OWNER_EMAIL || existing.role === 'OWNER') {
      return NextResponse.json({ error: 'Cannot delete the primary Studio Owner account.' }, { status: 400 });
    }

    await accessDb.colleagueAccess.delete({ where: { id: params.id } });
    await db.user.updateMany({
      where: { email: existing.email },
      data: { active: false },
    });

    await logAccessEvent({
      actorEmail: actor.email,
      targetEmail: existing.email,
      action: 'REVOKE_ACCESS',
      details: 'Removed colleague from ColleagueAccess database',
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('DELETE /api/access/colleagues/[id] error:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete colleague' }, { status: 500 });
  }
}
