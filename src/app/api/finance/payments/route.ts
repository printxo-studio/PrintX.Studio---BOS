import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { safeFloat, safeDate, nextSequentialCode, handlePrismaError } from '@/lib/api-helpers';
import { createNotificationSafe, invalidateNotificationSyncCache } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const payments = await db.payment.findMany({
      orderBy: { paymentDate: 'desc' },
      include: {
        customer: true,
        invoice: true,
      },
    });
    return NextResponse.json(payments);
  } catch (error) {
    return handlePrismaError(error, 'Failed to fetch payments');
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const amount = safeFloat(body.amount, 0);

    if (amount <= 0) {
      return NextResponse.json({ error: 'Payment amount must be greater than zero.' }, { status: 400 });
    }
    if (!body.customerId) {
      return NextResponse.json({ error: 'Customer is required.' }, { status: 400 });
    }

    const paymentCode = await nextSequentialCode({
      findExisting: () => db.payment.findMany({ select: { paymentCode: true } }),
      field: 'paymentCode',
      prefix: 'PAY',
      pad: 4,
      includeYear: true,
    });

    const paymentStatus = body.status || 'CONFIRMED';

    const payment = await db.$transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          paymentCode,
          invoiceId: body.invoiceId || null,
          customerId: body.customerId,
          amount,
          paymentDate: safeDate(body.paymentDate) || new Date(),
          paymentMethod: body.paymentMethod || 'UPI',
          referenceNumber: body.referenceNumber || null,
          status: paymentStatus,
          notes: body.notes || null,
        },
        include: { customer: true, invoice: true },
      });

      if (body.invoiceId) {
        const invoice = await tx.invoice.findUnique({
          where: { id: body.invoiceId },
          include: { payments: { where: { status: 'CONFIRMED' } } },
        });

        if (invoice) {
          const totalPaid = invoice.payments.reduce((sum, p) => sum + p.amount, 0);
          const balanceDue = Math.max(0, Math.round((invoice.grandTotal - totalPaid) * 100) / 100);
          const isPastDue = invoice.dueDate ? new Date(invoice.dueDate).getTime() < Date.now() : false;
          const newStatus =
            balanceDue <= 0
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
            const orderTotal = orderInvoices.reduce((s, i) => s + i.grandTotal, 0);
            const orderPaid = orderInvoices.reduce((s, i) => s + i.amountPaid, 0);
            await tx.order.update({
              where: { id: invoice.orderId },
              data: {
                paymentStatus:
                  orderPaid >= orderTotal && orderTotal > 0
                    ? 'PAID'
                    : orderPaid > 0
                    ? 'PARTIAL'
                    : 'PENDING',
              },
            });
          }
        }
      }

      return created;
    });

    if (paymentStatus === 'CONFIRMED') {
      await createNotificationSafe({
        type: 'PAYMENT_RECEIVED',
        entityType: 'Payment',
        entityId: payment.id,
        title: `Payment Received: ₹${Math.round(amount).toLocaleString('en-IN')}`,
        message: `${payment.customer?.name || 'Customer'} via ${payment.paymentMethod}${payment.invoice ? ` for ${payment.invoice.invoiceNumber}` : ''}.`,
      });
    }
    invalidateNotificationSyncCache();

    return NextResponse.json(payment, { status: 201 });
  } catch (error) {
    return handlePrismaError(error, 'Failed to record payment');
  }
}
