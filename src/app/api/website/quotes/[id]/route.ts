import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const current = await db.quote.findUnique({
      where: { id: params.id },
      include: { customPrintRequest: true, items: true },
    });
    if (!current) {
      return NextResponse.json({ error: 'Quote not found' }, { status: 404 });
    }

    const updateData: any = {};
    if (body.status !== undefined) updateData.status = body.status;
    if (body.notes !== undefined) updateData.notes = body.notes;
    if (body.deliveryEstimate !== undefined) updateData.deliveryEstimate = body.deliveryEstimate;
    if (body.validUntil !== undefined) updateData.validUntil = new Date(body.validUntil);
    if (body.grandTotal !== undefined) {
      const gt = Number(body.grandTotal) || 0;
      const ec = body.estimatedCost !== undefined ? Number(body.estimatedCost) || 0 : current.estimatedCost;
      updateData.subtotal = gt;
      updateData.grandTotal = gt;
      updateData.estimatedCost = ec;
      updateData.estimatedProfit = Math.max(0, gt - ec);
      updateData.marginPercent = gt > 0 ? Math.round(((gt - ec) / gt) * 1000) / 10 : 0;
    } else if (body.estimatedCost !== undefined) {
      const ec = Number(body.estimatedCost) || 0;
      updateData.estimatedCost = ec;
      updateData.estimatedProfit = Math.max(0, current.grandTotal - ec);
      updateData.marginPercent =
        current.grandTotal > 0 ? Math.round(((current.grandTotal - ec) / current.grandTotal) * 1000) / 10 : 0;
    }

    const updated = await db.$transaction(async (tx) => {
      const q = await tx.quote.update({
        where: { id: params.id },
        data: updateData,
        include: { customer: true, items: true, orders: true, customPrintRequest: true },
      });

      if (current.customPrintRequest) {
        const nextReqStatus =
          q.status === 'SENT'
            ? 'QUOTE_SENT'
            : q.status === 'ACCEPTED'
            ? 'APPROVED'
            : q.status === 'REJECTED'
            ? 'REJECTED'
            : q.status === 'CONVERTED'
            ? 'IN_PRODUCTION'
            : undefined;
        await tx.customPrintRequest.update({
          where: { id: current.customPrintRequest.id },
          data: {
            ...(nextReqStatus && { status: nextReqStatus }),
            ...(body.grandTotal !== undefined && { estimatedPrice: q.grandTotal }),
          },
        });
      }

      return q;
    });

    return NextResponse.json({ success: true, quote: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update quote' }, { status: 500 });
  }
}
