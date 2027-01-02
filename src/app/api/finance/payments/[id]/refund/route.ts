import { NextResponse } from 'next/server';
import { db, withDbRetry, invalidateServerCache } from '@/lib/db';
import { nextSequentialCode, handlePrismaError, safeFloat } from '@/lib/api-helpers';
import { createNotificationSafe, invalidateNotificationSyncCache } from '@/lib/notifications';
import {
  createRazorpayRefundBos,
  isBosGatewayConfigured,
  requireFinanceAccess,
} from '@/lib/razorpay';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await requireFinanceAccess();
    if (!session || session.canEdit === false) {
      return NextResponse.json(
        { error: 'Forbidden: Only authorized finance administrators can initiate refunds.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const refundAmount = safeFloat(body.amount, 0);
    const reason = String(body.reason || 'Admin refund from Layers 3D BOS').trim();

    if (refundAmount <= 0) {
      return NextResponse.json({ error: 'Refund amount must be positive.' }, { status: 400 });
    }

    const payment = await withDbRetry(() =>
      db.payment.findUnique({
        where: { id: params.id },
        include: { invoice: true, order: true, customer: true },
      })
    );

    if (!payment) {
      return NextResponse.json({ error: 'Payment not found.' }, { status: 404 });
    }

    if (payment.status !== 'CONFIRMED' && payment.lifecycleStatus !== 'PARTIALLY_REFUNDED') {
      return NextResponse.json(
        { error: `Only confirmed payments can be refunded (current status: ${payment.status}).` },
        { status: 400 }
      );
    }

    const remainingRefundable = Math.round((payment.amount - payment.refundedAmount) * 100) / 100;
    if (refundAmount > remainingRefundable + 0.01) {
      return NextResponse.json(
        {
          error: `Refund amount ₹${refundAmount} exceeds remaining refundable balance of ₹${remainingRefundable}.`,
        },
        { status: 400 }
      );
    }

    const refundCode = await nextSequentialCode({
      findExisting: () => db.paymentRefund.findMany({ select: { refundCode: true } }),
      field: 'refundCode',
      prefix: 'REF',
      pad: 4,
      includeYear: true,
    });

    let gatewayRefundId: string | null = null;
    let refundStatus: 'PENDING' | 'PROCESSED' | 'FAILED' = 'PROCESSED';

    if (payment.gateway === 'RAZORPAY' && payment.gatewayPaymentId) {
      if (!isBosGatewayConfigured()) {
        return NextResponse.json(
          { error: 'Razorpay credentials missing in BOS environment.' },
          { status: 503 }
        );
      }

      const rzpRefund = await createRazorpayRefundBos(
        payment.gatewayPaymentId,
        Math.round(refundAmount * 100),
        refundCode,
        { reason, initiatedBy: session.email, paymentCode: payment.paymentCode }
      );
      gatewayRefundId = String(rzpRefund.id);
      refundStatus =
        rzpRefund.status === 'processed'
          ? 'PROCESSED'
          : rzpRefund.status === 'failed'
          ? 'FAILED'
          : 'PENDING';
    }

    const result = await withDbRetry(() =>
      db.$transaction(async (tx) => {
        const refundRecord = await tx.paymentRefund.create({
          data: {
            refundCode,
            paymentId: payment.id,
            orderId: payment.orderId || payment.invoice?.orderId || null,
            gateway: payment.gateway || 'MANUAL',
            gatewayRefundId,
            amount: refundAmount,
            currency: payment.currency || 'INR',
            reason,
            status: refundStatus,
            initiatedBy: session.email,
            processedAt: refundStatus === 'PROCESSED' ? new Date() : null,
          },
        });

        const nextRefundedTotal =
          refundStatus === 'FAILED'
            ? payment.refundedAmount
            : Math.round((payment.refundedAmount + refundAmount) * 100) / 100;
        const isFull = nextRefundedTotal >= payment.amount - 0.01;

        const updatedPayment = await tx.payment.update({
          where: { id: payment.id },
          data: {
            refundedAmount: nextRefundedTotal,
            refundStatus:
              refundStatus === 'FAILED'
                ? 'FAILED'
                : isFull
                ? refundStatus === 'PENDING'
                  ? 'PENDING'
                  : 'REFUNDED'
                : 'PARTIAL',
            lifecycleStatus:
              refundStatus === 'FAILED'
                ? payment.lifecycleStatus
                : isFull
                ? 'REFUNDED'
                : 'PARTIALLY_REFUNDED',
            status:
              refundStatus === 'PROCESSED' && isFull
                ? 'REFUNDED'
                : payment.status,
          },
        });

        const linkedOrderId = payment.orderId || payment.invoice?.orderId;
        if (linkedOrderId && isFull && refundStatus !== 'FAILED') {
          await tx.order.update({
            where: { id: linkedOrderId },
            data: { paymentStatus: 'REFUNDED' },
          });
        }

        if (payment.invoiceId && refundStatus !== 'FAILED') {
          await tx.invoice.update({
            where: { id: payment.invoiceId },
            data: {
              amountPaid: Math.max(0, Math.round((payment.amount - nextRefundedTotal) * 100) / 100),
              status: isFull ? 'CANCELLED' : 'PARTIALLY_PAID',
            },
          });
        }

        await tx.paymentEvent.create({
          data: {
            paymentId: payment.id,
            orderId: linkedOrderId || null,
            gateway: payment.gateway || 'MANUAL',
            eventType: refundStatus === 'PROCESSED' ? 'REFUND_PROCESSED' : 'REFUND_INITIATED',
            gatewayOrderId: payment.gatewayOrderId,
            gatewayPaymentId: payment.gatewayPaymentId,
            status: refundStatus,
            amount: refundAmount,
            payloadSummary: JSON.stringify({
              refundCode,
              gatewayRefundId,
              reason,
              initiatedBy: session.email,
            }),
          },
        });

        await tx.auditLog.create({
          data: {
            userId: session.userId,
            action: 'REFUND',
            entity: 'Payment',
            entityId: payment.id,
            oldValue: JSON.stringify({ refundedAmount: payment.refundedAmount, status: payment.status }),
            newValue: JSON.stringify({ refundCode, refundAmount, refundStatus, gatewayRefundId }),
          },
        });

        return { refundRecord, updatedPayment };
      })
    );

    await createNotificationSafe({
      type: 'PAYMENT_REFUNDED',
      entityType: 'Payment',
      entityId: payment.id,
      title: `Refund ${refundStatus}: ₹${Math.round(refundAmount).toLocaleString('en-IN')}`,
      message: `${payment.paymentCode} (${refundCode}) for ${payment.customer?.name || 'Customer'} • ${reason}`,
    });
    invalidateNotificationSyncCache();
    invalidateServerCache('bos:dashboard');

    return NextResponse.json({ success: true, ...result }, { status: 201 });
  } catch (error) {
    return handlePrismaError(error, 'Failed to process refund');
  }
}
