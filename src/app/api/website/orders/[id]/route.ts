import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const updateData: any = {};

    // Permitted customer-commerce updates without breaking Manufacturing Orders workflow
    if (body.overallStatus !== undefined) updateData.overallStatus = body.overallStatus;
    if (body.paymentStatus !== undefined) updateData.paymentStatus = body.paymentStatus;
    if (body.shippingStatus !== undefined) updateData.shippingStatus = body.shippingStatus;
    if (body.shippingAddress !== undefined) updateData.shippingAddress = body.shippingAddress;
    if (body.shippingMethod !== undefined) updateData.shippingMethod = body.shippingMethod;
    if (body.notes !== undefined) updateData.notes = body.notes;

    const updated = await db.order.update({
      where: { id: params.id },
      data: updateData,
      include: {
        customer: true,
        items: true,
        shipments: true,
        invoices: { include: { payments: true } },
        quote: true,
      },
    });

    return NextResponse.json({ success: true, order: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update order' }, { status: 500 });
  }
}
