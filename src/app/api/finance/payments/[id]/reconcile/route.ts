import { NextResponse } from 'next/server';
import { db, withDbRetry, invalidateServerCache } from '@/lib/db';
import { handlePrismaError } from '@/lib/api-helpers';
import { invalidateNotificationSyncCache } from '@/lib/notifications';
import {
  fetchRazorpayOrderPaymentsBos,
  fetchRazorpayPaymentBos,
  isBosGatewayConfigured,
  requireFinanceAccess,
} from '@/lib/razorpay';

export const dynamic = 'force-dynamic';

export async function POST(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await requireFinanceAccess();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isBosGatewayConfigured()) {
      return NextResponse.json(
        { error: 'Razorpay credentials not configured on BOS.' },
        { status: 503 }
      );
    }

    const payment = await withDbRetry(() =>
      db.payment.findUnique({
        where: { id: params.id },
        include: { invoice: true },
      })
    );

    if (!payment) {
      return NextResponse.json({ error: 'Payment not found.' }, { status: 404 });
    }

    let rzpPayment: any = null;
    if (payment.gatewayPaymentId) {
      rzpPayment = await fetchRazorpayPaymentBos(payment.gatewayPaymentId);
    } else if (payment.gatewayOrderId) {
      const candidates = await fetchRazorpayOrderPaymentsBos(payment.gatewayOrderId);
      rzpPayment =
        candidates.find((c: any) => c.status === 'captured') ||
        candidates.find((c: any) => c.status === 'authorized') ||
        candidates[0] ||
        null;
    }

    if (!rzpPayment) {
      return NextResponse.json({
        success: true,
        synced: false,
        message: 'No payment attempt recorded yet on Razorpay for this gateway order.',
      });
    }

    const rzpStatus = String(rzpPayment.status || '').toLowerCase();
    const methodUpper = String(rzpPayment.method || payment.paymentMethod || 'RAZORPAY').toUpperCase();
    const acq = rzpPayment.acquirer_data || {};
    const refNumber =
      acq.rrn || acq.upi_transaction_id || acq.bank_transaction_id || rzpPayment.id;

    const updated = await withDbRetry(() =>
      db.$transaction(async (tx) => {
        const isCaptured = rzpStatus === 'captured';
        const isFailed = rzpStatus === 'failed';
        const nextDbStatus =
          payment.status === 'REFUNDED'
            ? 'REFUNDED'
            : isCaptured
            ? 'CONFIRMED'
            : isFailed && payment.status !== 'CONFIRMED'
            ? 'FAILED'
            : payment.status;

        const nextLifecycle =
          payment.refundStatus === 'REFUNDED'
            ? 'REFUNDED'
            : payment.refundStatus === 'PARTIAL'
            ? 'PARTIALLY_REFUNDED'
            : isCaptured
            ? 'SUCCESSFUL'
            : rzpStatus === 'authorized'
            ? 'AUTHORIZED'
            : isFailed
            ? 'FAILED'
            : 'PENDING';

        const updatedPay = await tx.payment.update({
          where: { id: payment.id },
          data: {
            gateway: 'RAZORPAY',
            gatewayPaymentId: String(rzpPayment.id),
            paymentMethod: methodUpper,
            referenceNumber: refNumber || payment.referenceNumber,
            gatewayFee: Number(rzpPayment.fee || 0) / 100,
            gatewayTax: Number(rzpPayment.tax || 0) / 100,
            lifecycleStatus: nextLifecycle,
            status: nextDbStatus,
            verifiedAt: isCaptured ? payment.verifiedAt || new Date() : payment.verifiedAt,
          },
        });

        if (isCaptured) {
          if (payment.invoiceId) {
            await tx.invoice.update({
              where: { id: payment.invoiceId },
              data: {
                amountPaid: updatedPay.amount,
                balanceDue: 0,
                status: 'PAID',
              },
            });
          }
          const linkedOrderId = payment.orderId || payment.invoice?.orderId;
          if (linkedOrderId) {
            await tx.order.update({
              where: { id: linkedOrderId },
              data: {
                paymentStatus: 'PAID',
                overallStatus: 'CONFIRMED',
              },
            });
          }
        }

        await tx.paymentEvent.create({
          data: {
            paymentId: payment.id,
            orderId: payment.orderId || payment.invoice?.orderId || null,
            gateway: 'RAZORPAY',
            eventType: 'BOS_MANUAL_RECONCILE',
            gatewayOrderId: payment.gatewayOrderId,
            gatewayPaymentId: String(rzpPayment.id),
            status: nextLifecycle,
            amount: Number(rzpPayment.amount || 0) / 100,
            payloadSummary: JSON.stringify({
              rzpStatus,
              feeInr: Number(rzpPayment.fee || 0) / 100,
              refNumber,
            }),
          },
        });

        return updatedPay;
      })
    );

    invalidateNotificationSyncCache();
    invalidateServerCache('bos:dashboard');

    return NextResponse.json({ success: true, synced: true, payment: updated });
  } catch (error) {
    return handlePrismaError(error, 'Failed to sync payment with Razorpay');
  }
}
