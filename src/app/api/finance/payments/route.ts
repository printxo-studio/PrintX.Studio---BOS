import { NextResponse } from 'next/server';
import { db, withDbRetry, invalidateServerCache } from '@/lib/db';
import { safeFloat, safeDate, nextSequentialCode, handlePrismaError } from '@/lib/api-helpers';
import { createNotificationSafe, invalidateNotificationSyncCache } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const payments = await withDbRetry(() =>
      db.payment.findMany({
        orderBy: { paymentDate: 'desc' },
        include: {
          customer: true,
          invoice: true,
          order: {
            select: {
              id: true,
              orderNumber: true,
              overallStatus: true,
              paymentStatus: true,
              totalAmount: true,
            },
          },
          refunds: {
            orderBy: { createdAt: 'desc' },
          },
          events: {
            orderBy: { createdAt: 'asc' },
          },
        },
      })
    );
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

    const payment = await withDbRetry(() =>
      db.$transaction(async (tx) => {
        let resolvedOrderId: string | null = body.orderId || null;
        if (!resolvedOrderId && body.invoiceId) {
          const invRef = await tx.invoice.findUnique({
            where: { id: body.invoiceId },
            select: { orderId: true },
          });
          resolvedOrderId = invRef?.orderId || null;
        }

        const created = await tx.payment.create({
          data: {
            paymentCode,
            invoiceId: body.invoiceId || null,
            orderId: resolvedOrderId,
            customerId: body.customerId,
            amount,
            currency: 'INR',
            paymentDate: safeDate(body.paymentDate) || new Date(),
            paymentMethod: body.paymentMethod || 'UPI',
            methodDetail: body.methodDetail || `${body.paymentMethod || 'UPI'} (Manual BOS Entry)`,
            referenceNumber: body.referenceNumber || null,
            gateway: 'MANUAL',
            settlementStatus: paymentStatus === 'CONFIRMED' ? 'SETTLED' : 'PENDING',
            lifecycleStatus: paymentStatus === 'CONFIRMED' ? 'SUCCESSFUL' : paymentStatus,
            verifiedAt: paymentStatus === 'CONFIRMED' ? new Date() : null,
            status: paymentStatus,
            notes: body.notes || null,
          },
          include: {
            customer: true,
            invoice: true,
            order: {
              select: {
                id: true,
                orderNumber: true,
                overallStatus: true,
                paymentStatus: true,
                totalAmount: true,
              },
            },
            refunds: true,
            events: true,
          },
        });

        await tx.paymentEvent.create({
          data: {
            paymentId: created.id,
            orderId: resolvedOrderId,
            gateway: 'MANUAL',
            eventType: 'MANUAL_BOS_RECORDED',
            status: created.lifecycleStatus,
            amount,
            payloadSummary: JSON.stringify({
              method: created.paymentMethod,
              referenceNumber: created.referenceNumber,
            }),
          },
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
      })
    );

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
    invalidateServerCache('bos:dashboard');

    return NextResponse.json(payment, { status: 201 });
  } catch (error) {
    return handlePrismaError(error, 'Failed to record payment');
  }
}
