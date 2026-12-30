import { NextResponse } from 'next/server';
import crypto from 'crypto';

/**
 * Safely parse a numeric value without letting `0` fall through to a default
 * or letting empty/invalid strings become `NaN`.
 */
export function safeFloat(val: unknown, fallback: number = 0): number {
  if (val === null || val === undefined || val === '') return fallback;
  const num = typeof val === 'number' ? val : parseFloat(String(val));
  return Number.isFinite(num) ? num : fallback;
}

export function safeFloatOrNull(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = typeof val === 'number' ? val : parseFloat(String(val));
  return Number.isFinite(num) ? num : null;
}

export function safeInt(val: unknown, fallback: number = 0): number {
  if (val === null || val === undefined || val === '') return fallback;
  const num = typeof val === 'number' ? Math.trunc(val) : parseInt(String(val), 10);
  return Number.isFinite(num) ? num : fallback;
}

export function safeIntOrNull(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = typeof val === 'number' ? Math.trunc(val) : parseInt(String(val), 10);
  return Number.isFinite(num) ? num : null;
}

export function safeDate(val: unknown): Date | null {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(String(val));
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Generates a collision-resistant human-readable code using the current year
 * and a sequential base + short random suffix if needed.
 */
export function formatYearCode(prefix: string, seq: number, pad: number = 4, includeYear: boolean = true): string {
  const year = new Date().getFullYear();
  const base = includeYear ? `${prefix}-${year}` : prefix;
  return `${base}-${String(seq).padStart(pad, '0')}`;
}

export function generateUniqueSuffix(): string {
  return crypto.randomBytes(2).toString('hex').toUpperCase();
}

/**
 * Compute next sequential numeric code from the existing maximum in DB,
 * avoiding `count() + 1` collisions after deletions.
 */
export function extractTrailingNumber(code?: string | null): number {
  if (!code) return 0;
  const match = String(code).match(/(\d+)$/);
  return match ? parseInt(match[1], 10) : 0;
}

export async function nextSequentialCode(options: {
  findExisting: () => Promise<Array<Record<string, any>>>;
  field: string;
  prefix: string;
  pad?: number;
  includeYear?: boolean;
}): Promise<string> {
  const { findExisting, field, prefix, pad = 4, includeYear = true } = options;
  const rows = await findExisting();
  let maxNum = 0;
  const yearStr = String(new Date().getFullYear());
  const expectedPrefix = includeYear ? `${prefix}-${yearStr}-` : `${prefix}-`;
  for (const row of rows) {
    const val = String(row?.[field] || '');
    if (includeYear && !val.startsWith(expectedPrefix)) continue;
    if (!includeYear && !val.startsWith(`${prefix}-`)) continue;
    const n = extractTrailingNumber(val);
    if (n > maxNum) maxNum = n;
  }
  return formatYearCode(prefix, maxNum + 1, pad, includeYear);
}

/**
 * Converts Prisma known request errors into clear HTTP responses instead of raw 500s.
 */
export function handlePrismaError(error: any, fallbackMessage: string = 'Database operation failed') {
  const code = error?.code;
  if (code === 'P2002') {
    const target = Array.isArray(error?.meta?.target) ? error.meta.target.join(', ') : error?.meta?.target || 'unique field';
    return NextResponse.json(
      { error: `A record with this ${target} already exists.` },
      { status: 409 }
    );
  }
  if (code === 'P2003') {
    return NextResponse.json(
      { error: 'Cannot complete operation because this record is referenced by other records.' },
      { status: 409 }
    );
  }
  if (code === 'P2025') {
    return NextResponse.json(
      { error: 'Record not found.' },
      { status: 404 }
    );
  }
  console.error(fallbackMessage, error);
  return NextResponse.json(
    { error: fallbackMessage },
    { status: 500 }
  );
}
