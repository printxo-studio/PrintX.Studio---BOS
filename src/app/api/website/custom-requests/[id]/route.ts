import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const existing = await db.customPrintRequest.findUnique({
      where: { id: params.id },
      include: { customer: true, quote: true, files: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Custom request not found' }, { status: 404 });
    }

    // Action: Create or link a Quote without duplicating
    if (body.action === 'CREATE_QUOTE') {
      if (existing.quoteId && existing.quote) {
        return NextResponse.json({
          success: true,
          request: existing,
          quote: existing.quote,
          message: 'A quotation is already linked to this request.',
        });
      }

      // Resolve customer if guest request
      let customerId = existing.customerId;
      if (!customerId) {
        const email = existing.guestEmail?.trim().toLowerCase();
        let cust = email
          ? await db.customer.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } })
          : null;
        if (!cust) {
          const cnt = await db.customer.count();
          cust = await db.customer.create({
            data: {
              customerCode: `CUST-${String(cnt + 1).padStart(3, '0')}`,
              name: existing.guestName || 'Custom Print Client',
              email: email || null,
              phone: existing.guestPhone || null,
              address: existing.shippingAddress || null,
              customerType: 'B2C',
              source: 'Website Storefront (Custom 3D Print)',
              status: 'ACTIVE',
            },
          });
        }
        customerId = cust.id;
      }

      const quotedAmount = Number(body.quotedAmount || existing.estimatedPrice || existing.targetBudget || 1499);
      const estimatedCost = Number(body.estimatedCost || Math.round(quotedAmount * 0.45));
      const qty = Math.max(1, existing.quantity || 1);
      const unitPrice = Math.round((quotedAmount / qty) * 100) / 100;
      const quoteCount = await db.quote.count();
      const year = new Date().getFullYear();
      const quoteNumber = `QTE-${year}-${String(quoteCount + 1).padStart(4, '0')}`;

      const result = await db.$transaction(async (tx) => {
        const quote = await tx.quote.create({
          data: {
            quoteNumber,
            customerId: customerId!,
            validUntil: new Date(Date.now() + 14 * 86400000),
            preparedBy: body.preparedBy || 'PrintX Studio BOS',
            deliveryEstimate: existing.deadline || '3-5 Working Days',
            status: body.sendImmediately ? 'SENT' : 'DRAFT',
            notes: `Custom Print Request ${existing.requestNumber}: ${existing.projectTitle}`,
            subtotal: quotedAmount,
            taxRate: 0,
            taxAmount: 0,
            grandTotal: quotedAmount,
            estimatedCost,
            estimatedProfit: Math.max(0, quotedAmount - estimatedCost),
            marginPercent: quotedAmount > 0 ? Math.round(((quotedAmount - estimatedCost) / quotedAmount) * 1000) / 10 : 0,
            items: {
              create: [
                {
                  name: existing.projectTitle,
                  description: `${existing.preferredMaterial} • ${existing.preferredColor || 'Standard'}${existing.multicolourRequired ? ' (Multicolour)' : ''} • ${existing.finish || 'Standard'}`,
                  quantity: qty,
                  unitPrice,
                  lineTotal: quotedAmount,
                  material: existing.preferredMaterial,
                },
              ],
            },
          },
          include: { items: true },
        });

        const updatedReq = await tx.customPrintRequest.update({
          where: { id: existing.id },
          data: {
            customerId,
            quoteId: quote.id,
            estimatedPrice: quotedAmount,
            status: body.sendImmediately ? 'QUOTE_SENT' : 'UNDER_REVIEW',
          },
          include: { customer: true, files: true, quote: true, order: true },
        });

        return { quote, updatedReq };
      });

      return NextResponse.json({ success: true, request: result.updatedReq, quote: result.quote });
    }

    // Action: Convert approved request into an Order using existing workflow (no duplicate order!)
    if (body.action === 'CONVERT_TO_ORDER') {
      if (existing.orderId) {
        return NextResponse.json({ error: 'Request is already converted to an order.' }, { status: 400 });
      }
      if (!existing.customerId) {
        return NextResponse.json({ error: 'Customer record must be linked before converting to order.' }, { status: 400 });
      }

      const total = existing.quote?.grandTotal ?? existing.estimatedPrice ?? existing.targetBudget ?? 0;
      const qty = Math.max(1, existing.quantity || 1);
      const unitPrice = Math.round((total / qty) * 100) / 100;

      const orderCount = await db.order.count();
      const orderNumber = `ORD-${new Date().getFullYear()}-${String(orderCount + 1).padStart(4, '0')}`;

      const result = await db.$transaction(async (tx) => {
        const order = await tx.order.create({
          data: {
            orderNumber,
            customerId: existing.customerId!,
            quoteId: existing.quoteId || null,
            orderDate: new Date(),
            dueDate: new Date(Date.now() + 7 * 86400000),
            subtotal: total,
            taxAmount: 0,
            totalAmount: total,
            paymentStatus: 'PENDING',
            productionStatus: 'PENDING',
            qcStatus: 'PENDING',
            shippingStatus: 'PENDING',
            overallStatus: 'CONFIRMED',
            source: 'WEBSITE_CUSTOM',
            shippingAddress: existing.shippingAddress || existing.customer?.address || null,
            notes: `Converted from Custom Print Request ${existing.requestNumber}`,
            items: {
              create: [
                {
                  name: existing.projectTitle,
                  description: `${existing.preferredMaterial} • ${existing.preferredColor || 'Standard'}`,
                  selectedMaterial: existing.preferredMaterial,
                  selectedColor: existing.preferredColor || null,
                  quantity: qty,
                  unitPrice,
                  taxRate: 0,
                  lineTotal: total,
                },
              ],
            },
          },
        });

        if (existing.quoteId) {
          await tx.quote.update({
            where: { id: existing.quoteId },
            data: { status: 'CONVERTED' },
          });
        }

        const updatedReq = await tx.customPrintRequest.update({
          where: { id: existing.id },
          data: {
            orderId: order.id,
            status: 'IN_PRODUCTION',
          },
          include: { customer: true, files: true, quote: true, order: true },
        });

        return { order, updatedReq };
      });

      return NextResponse.json({ success: true, order: result.order, request: result.updatedReq });
    }

    // Standard field updates
    const updateData: any = {};
    if (body.status !== undefined) updateData.status = body.status;
    if (body.internalNotes !== undefined) updateData.internalNotes = body.internalNotes;
    if (body.estimatedPrice !== undefined) updateData.estimatedPrice = Number(body.estimatedPrice) || 0;
    if (body.quoteId !== undefined) updateData.quoteId = body.quoteId || null;

    const updated = await db.customPrintRequest.update({
      where: { id: params.id },
      data: updateData,
      include: { customer: true, files: true, quote: true, order: true },
    });

    return NextResponse.json({ success: true, request: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update custom request' }, { status: 500 });
  }
}
