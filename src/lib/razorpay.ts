import { cookies } from 'next/headers';
import { verifySessionToken, COOKIE_NAME, type SessionPayload } from '@/lib/session';

const RAZORPAY_API_BASE = 'https://api.razorpay.com/v1';

function getConfig() {
  const keyId = (process.env.PAYMENT_KEY_ID || process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.PAYMENT_KEY_SECRET || process.env.RAZORPAY_KEY_SECRET || '').trim();
  return { keyId, keySecret };
}

function isPlaceholder(val: string) {
  if (!val) return true;
  const l = val.toLowerCase();
  return l.includes('placeholder') || l.includes('your_') || l === 'test';
}

export function isBosGatewayConfigured(): boolean {
  const { keyId, keySecret } = getConfig();
  return !isPlaceholder(keyId) && !isPlaceholder(keySecret);
}

async function razorpayBosFetch<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const { keyId, keySecret } = getConfig();
  if (isPlaceholder(keyId) || isPlaceholder(keySecret)) {
    throw new Error('Razorpay API credentials (PAYMENT_KEY_ID / PAYMENT_KEY_SECRET) are not configured on BOS.');
  }

  const encoded = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const res = await fetch(`${RAZORPAY_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${encoded}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
    signal: AbortSignal.timeout(12_000),
    cache: 'no-store',
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(json?.error?.description || json?.error?.reason || `Razorpay HTTP ${res.status}`);
  }
  return json as T;
}

export async function fetchRazorpayPaymentBos(gatewayPaymentId: string) {
  return razorpayBosFetch<any>(`/payments/${encodeURIComponent(gatewayPaymentId)}`);
}

export async function fetchRazorpayOrderPaymentsBos(gatewayOrderId: string) {
  const data = await razorpayBosFetch<any>(`/orders/${encodeURIComponent(gatewayOrderId)}/payments`);
  return Array.isArray(data?.items) ? data.items : [];
}

export async function createRazorpayRefundBos(
  gatewayPaymentId: string,
  amountPaise: number,
  receipt?: string,
  notes?: Record<string, string>
) {
  return razorpayBosFetch<any>(`/payments/${encodeURIComponent(gatewayPaymentId)}/refund`, {
    method: 'POST',
    body: JSON.stringify({
      amount: Math.round(amountPaise),
      speed: 'normal',
      ...(receipt ? { receipt: receipt.slice(0, 40) } : {}),
      notes: notes || {},
    }),
  });
}

export async function requireFinanceAccess(): Promise<SessionPayload | null> {
  const token = cookies().get(COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await verifySessionToken(token);
  if (!session) return null;
  const allowedRoles = new Set(['OWNER', 'ADMIN', 'FINANCE', 'MANAGER']);
  if (!allowedRoles.has(session.role) && !session.canViewFinancials) {
    return null;
  }
  return session;
}
