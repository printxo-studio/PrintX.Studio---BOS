import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { handlePrismaError } from '@/lib/api-helpers';
import { invalidateNotificationSyncCache } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

async function reconcileInvoiceAndOrder(tx: any, invoiceId: string) {
  const invoice = await tx.invoice.findUnique({
    where: { id: invoiceId },
    include: { payments: { where: { status: 'CONFIRMED' } } },
  });
  if (!invoice) return;

  const totalPaid = invoice.payments.reduce((sum: number, p: any) => sum + p.amount, 0);
  const balanceDue = Math.max(0, Math.round((invoice.grandTotal - totalPaid) * 100) / 100);
  const isPastDue = invoice.dueDate ? new Date(invoice.dueDate).getTime() < Date.now() : false;
  const newStatus =
    invoice.status === 'CANCELLED'
      ? 'CANCELLED'
      : balanceDue <= 0
      ? 'PAID'
      : totalPaid > 0
      ? 'PARTIALLY_PAID'
      : isPastDue
      ? 'OVERDUE'
      : 'ISSUED';

  await tx.invoice.update({
    where: { id: invoice.id },
    data: {
      amountPaid: totalPaid,
      balanceDue,
      status: newStatus,
    },
  });

  if (invoice.orderId) {
    const orderInvoices = await tx.invoice.findMany({
      where: { orderId: invoice.orderId, status: { not: 'CANCELLED' } },
      select: { grandTotal: true, amountPaid: true },
    });
    const orderTotal = orderInvoices.reduce((s: number, i: any) => s + i.grandTotal, 0);
    const orderPaid = orderInvoices.reduce((s: number, i: any) => s + i.amountPaid, 0);
    await tx.order.update({
      where: { id: invoice.orderId },
      data: {
        paymentStatus:
          orderPaid >= orderTotal && orderTotal > 0 ? 'PAID' : orderPaid > 0 ? 'PARTIAL' : 'PENDING',
      },
    });
  }
}

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const payment = await db.payment.findUnique({
      where: { id: params.id },
      include: { customer: true, invoice: true },
    });
    if (!payment) return NextResponse.json({ error: 'Payment not found' }, { status: 404 });
    return NextResponse.json(payment);
  } catch (error) {
    return handlePrismaError(error, 'Failed to fetch payment');
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const updated = await db.$transaction(async (tx) => {
      const payment = await tx.payment.update({
        where: { id: params.id },
        data: {
          ...(body.paymentMethod !== undefined && { paymentMethod: body.paymentMethod }),
          ...(body.referenceNumber !== undefined && { referenceNumber: body.referenceNumber }),
          ...(body.notes !== undefined && { notes: body.notes }),
          ...(body.status !== undefined && { status: body.status }),
        },
      });
      if (payment.invoiceId) {
        await reconcileInvoiceAndOrder(tx, payment.invoiceId);
      }
      return payment;
    });
    invalidateNotificationSyncCache();
    return NextResponse.json(updated);
  } catch (error) {
    return handlePrismaError(error, 'Failed to update payment');
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await db.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({ where: { id: params.id } });
      if (!payment) throw Object.assign(new Error('Not found'), { code: 'P2025' });
      const invoiceId = payment.invoiceId;
      await tx.payment.delete({ where: { id: params.id } });
      if (invoiceId) {
        await reconcileInvoiceAndOrder(tx, invoiceId);
      }
    });
    invalidateNotificationSyncCache();
    return NextResponse.json({ success: true });
  } catch (error) {
    return handlePrismaError(error, 'Failed to delete payment');
  }
}
