import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { safeDate, handlePrismaError } from '@/lib/api-helpers';
import { invalidateNotificationSyncCache } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const invoice = await db.invoice.findUnique({
      where: { id: params.id },
      include: {
        customer: true,
        order: true,
        items: true,
        payments: {
          orderBy: { paymentDate: 'desc' },
        },
      },
    });

    if (!invoice) {
      return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
    }

    return NextResponse.json(invoice);
  } catch (error) {
    return handlePrismaError(error, 'Failed to fetch invoice');
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();

    const updated = await db.$transaction(async (tx) => {
      const existing = await tx.invoice.findUnique({ where: { id: params.id } });
      if (!existing) throw Object.assign(new Error('Not found'), { code: 'P2025' });

      const data: any = {
        ...(body.status && { status: body.status }),
        ...(body.notes !== undefined && { notes: body.notes }),
        ...(body.dueDate !== undefined && safeDate(body.dueDate) && { dueDate: safeDate(body.dueDate) }),
      };

      if (body.status === 'PAID') {
        data.amountPaid = existing.grandTotal;
        data.balanceDue = 0;
      } else if (body.status === 'CANCELLED') {
        data.balanceDue = 0;
      } else if (body.status === 'ISSUED' && existing.status === 'CANCELLED') {
        data.balanceDue = Math.max(0, existing.grandTotal - existing.amountPaid);
      }

      const inv = await tx.invoice.update({
        where: { id: params.id },
        data,
      });

      if (inv.orderId && body.status) {
        const orderInvoices = await tx.invoice.findMany({
          where: { orderId: inv.orderId, status: { not: 'CANCELLED' } },
          select: { grandTotal: true, amountPaid: true },
        });
        const orderTotal = orderInvoices.reduce((s, i) => s + i.grandTotal, 0);
        const orderPaid = orderInvoices.reduce((s, i) => s + i.amountPaid, 0);
        await tx.order.update({
          where: { id: inv.orderId },
          data: {
            paymentStatus:
              orderPaid >= orderTotal && orderTotal > 0 ? 'PAID' : orderPaid > 0 ? 'PARTIAL' : 'PENDING',
          },
        });
      }

      return inv;
    });

    invalidateNotificationSyncCache();
    return NextResponse.json(updated);
  } catch (error) {
    return handlePrismaError(error, 'Failed to update invoice');
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await db.invoice.delete({ where: { id: params.id } });
    invalidateNotificationSyncCache();
    return NextResponse.json({ success: true });
  } catch (error) {
    return handlePrismaError(error, 'Failed to delete invoice');
  }
}
