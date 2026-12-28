import crypto from 'crypto';
import { db } from '@/lib/db';
import {
  accessDb,
  ensureOwnerAccessRecord,
  parseAllowedModules,
  logAccessEvent,
} from '@/lib/access-db';
import { COOKIE_NAME, SessionPayload } from './session';

export { COOKIE_NAME };
export type { SessionPayload };

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  try {
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(key, 'hex'));
  } catch {
    return false;
  }
}

// Master password fallback for initial owner setup
export const DEFAULT_OWNER_EMAIL = (process.env.OWNER_EMAIL || 'printxo.studio@gmail.com').trim().toLowerCase();
export const DEFAULT_OWNER_PASSWORD = process.env.OWNER_PASSWORD || 'PrintX@2026!';

export interface AuthenticatedPrincipal {
  id: string;
  email: string;
  name: string;
  role: string;
  allowedModules: string[];
  canEdit: boolean;
  canDelete: boolean;
  canViewFinancials: boolean;
}

export async function authenticateUser(
  email: string,
  password: string
): Promise<AuthenticatedPrincipal | null> {
  const normalizedEmail = email.trim().toLowerCase();

  // Ensure owner exists in dedicated ColleagueAccess registry
  if (normalizedEmail === DEFAULT_OWNER_EMAIL) {
    await ensureOwnerAccessRecord(DEFAULT_OWNER_EMAIL);
  }

  // Check colleague accessibility record
  const accessRecord = await accessDb.colleagueAccess.findUnique({
    where: { email: normalizedEmail },
  });

  if (accessRecord && (!accessRecord.active || !accessRecord.allowPasswordLogin)) {
    return null;
  }

  // Find user in primary database
  let user = await db.user.findUnique({
    where: { email: normalizedEmail },
  });

  // If owner account doesn't exist yet, auto-create
  if (!user && normalizedEmail === DEFAULT_OWNER_EMAIL) {
    user = await db.user.create({
      data: {
        email: DEFAULT_OWNER_EMAIL,
        name: 'LAYERS 3D Studio Owner',
        role: 'OWNER',
        phone: '+91 98765 43210',
        passwordHash: hashPassword(DEFAULT_OWNER_PASSWORD),
      },
    });
  }

  if (!user || !user.active) {
    return null;
  }

  // Verify password
  if (!user.passwordHash) {
    if (normalizedEmail === DEFAULT_OWNER_EMAIL && password === DEFAULT_OWNER_PASSWORD) {
      await db.user.update({
        where: { id: user.id },
        data: { passwordHash: hashPassword(password) },
      });
    } else {
      return null;
    }
  } else {
    const isValid = verifyPassword(password, user.passwordHash);
    if (!isValid) {
      if (!(user.email === DEFAULT_OWNER_EMAIL && password === DEFAULT_OWNER_PASSWORD)) {
        return null;
      }
    }
  }

  if (accessRecord) {
    await accessDb.colleagueAccess.update({
      where: { id: accessRecord.id },
      data: { lastLoginAt: new Date(), lastAuthProvider: 'PASSWORD' },
    });
  }

  const role = accessRecord?.role || user.role;
  return {
    id: user.id,
    email: user.email,
    name: accessRecord?.name || user.name,
    role,
    allowedModules: parseAllowedModules(accessRecord?.allowedModules, role),
    canEdit: accessRecord ? accessRecord.canEdit : true,
    canDelete: accessRecord ? accessRecord.canDelete : role === 'OWNER' || role === 'ADMIN',
    canViewFinancials: accessRecord ? accessRecord.canViewFinancials : role === 'OWNER' || role === 'ADMIN',
  };
}

export async function authenticateGoogleColleague(params: {
  email: string;
  name?: string;
  picture?: string;
}): Promise<AuthenticatedPrincipal | null> {
  const normalizedEmail = params.email.trim().toLowerCase();

  if (normalizedEmail === DEFAULT_OWNER_EMAIL) {
    await ensureOwnerAccessRecord(DEFAULT_OWNER_EMAIL);
  }

  const accessRecord = await accessDb.colleagueAccess.findUnique({
    where: { email: normalizedEmail },
  });

  // Strict allowlist check: must exist in ColleagueAccess, be active, and allowGoogleLogin === true
  if (!accessRecord || !accessRecord.active || !accessRecord.allowGoogleLogin) {
    await logAccessEvent({
      actorEmail: normalizedEmail,
      targetEmail: normalizedEmail,
      action: 'GOOGLE_DENIED',
      details: !accessRecord
        ? 'Email not registered in ColleagueAccess DB'
        : !accessRecord.active
        ? 'Colleague access is revoked/inactive'
        : 'Google sign-in disabled for this colleague',
    });
    return null;
  }

  // Sync or create User record so auditLogs/tasks relations stay intact
  let user = await db.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user) {
    user = await db.user.create({
      data: {
        email: normalizedEmail,
        name: params.name || accessRecord.name,
        role: accessRecord.role,
        avatar: params.picture || null,
        active: true,
      },
    });
  } else {
    user = await db.user.update({
      where: { id: user.id },
      data: {
        role: accessRecord.role,
        avatar: params.picture || user.avatar,
        active: accessRecord.active,
      },
    });
  }

  await accessDb.colleagueAccess.update({
    where: { id: accessRecord.id },
    data: {
      avatarUrl: params.picture || accessRecord.avatarUrl,
      lastLoginAt: new Date(),
      lastAuthProvider: 'GOOGLE',
    },
  });

  await logAccessEvent({
    actorEmail: normalizedEmail,
    targetEmail: normalizedEmail,
    action: 'GOOGLE_LOGIN',
    details: `Signed in via Google OAuth (${accessRecord.role})`,
  });

  return {
    id: user.id,
    email: user.email,
    name: accessRecord.name || user.name,
    role: accessRecord.role,
    allowedModules: parseAllowedModules(accessRecord.allowedModules, accessRecord.role),
    canEdit: accessRecord.canEdit,
    canDelete: accessRecord.canDelete,
    canViewFinancials: accessRecord.canViewFinancials,
  };
}
