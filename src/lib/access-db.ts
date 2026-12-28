import { PrismaClient } from '@prisma/client';
import { db } from './db';
import {
  ACCESS_MODULE_GROUPS,
  ROLE_DEFAULT_MODULES,
  getGroupForPath,
  isPathAllowed,
} from './permissions';

export { ACCESS_MODULE_GROUPS, ROLE_DEFAULT_MODULES, getGroupForPath, isPathAllowed };

/**
 * Dedicated Access Control Database Client.
 * Uses ACCESS_DATABASE_URL when a separate database instance is configured,
 * otherwise uses the dedicated ColleagueAccess & AccessAuditLog tables in the primary Postgres DB.
 */
const globalForAccessDb = globalThis as unknown as {
  accessPrisma: PrismaClient | undefined;
};

export const isSeparateAccessDbConfigured = Boolean(
  process.env.ACCESS_DATABASE_URL &&
    process.env.ACCESS_DATABASE_URL.trim() !== '' &&
    process.env.ACCESS_DATABASE_URL !== process.env.DATABASE_URL
);

export const accessDb: PrismaClient = isSeparateAccessDbConfigured
  ? globalForAccessDb.accessPrisma ??
    new PrismaClient({
      datasources: { db: { url: process.env.ACCESS_DATABASE_URL } },
    })
  : db;

if (process.env.NODE_ENV !== 'production' && isSeparateAccessDbConfigured) {
  globalForAccessDb.accessPrisma = accessDb;
}

export function parseAllowedModules(raw?: string | null, role?: string): string[] {
  if (role === 'OWNER') return ['ALL'];
  if (!raw) return ROLE_DEFAULT_MODULES[role || 'VIEWER'] || ['overview'];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map(String);
    }
  } catch {}
  return ['overview'];
}

export async function logAccessEvent(params: {
  actorEmail: string;
  targetEmail: string;
  action: string;
  details?: string;
}) {
  try {
    await accessDb.accessAuditLog.create({
      data: {
        actorEmail: params.actorEmail,
        targetEmail: params.targetEmail,
        action: params.action,
        details: params.details || null,
      },
    });
  } catch (err) {
    console.error('AccessAuditLog write error:', err);
  }
}

export async function ensureOwnerAccessRecord(ownerEmail: string) {
  const normalized = ownerEmail.trim().toLowerCase();
  try {
    const existing = await accessDb.colleagueAccess.findUnique({
      where: { email: normalized },
    });
    if (!existing) {
      return await accessDb.colleagueAccess.create({
        data: {
          email: normalized,
          name: 'LAYERS 3D Studio Owner',
          role: 'OWNER',
          department: 'Executive',
          active: true,
          allowGoogleLogin: true,
          allowPasswordLogin: true,
          allowedModules: JSON.stringify(['ALL']),
          canEdit: true,
          canDelete: true,
          canViewFinancials: true,
          invitedBy: 'SYSTEM',
        },
      });
    }
    return existing;
  } catch (err) {
    console.error('ensureOwnerAccessRecord error:', err);
    return null;
  }
}
