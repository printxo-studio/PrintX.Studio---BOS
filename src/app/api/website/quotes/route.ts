import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [quotes, customers, customRequests] = await Promise.all([
      db.quote.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          customer: {
            select: { id: true, customerCode: true, name: true, email: true, phone: true },
          },
          items: true,
          orders: { select: { id: true, orderNumber: true, overallStatus: true } },
          customPrintRequest: {
            include: { files: true },
          },
        },
      }),
      db.customer.findMany({
        where: { isDeactivated: false },
        select: { id: true, customerCode: true, name: true, email: true },
        orderBy: { name: 'asc' },
      }),
      db.customPrintRequest.findMany({
        where: { quoteId: null },
        select: { id: true, requestNumber: true, projectTitle: true, customerId: true, preferredMaterial: true, quantity: true, targetBudget: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return NextResponse.json({ success: true, quotes, customers, unlinkedRequests: customRequests });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to load website quotes' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.customerId) {
      return NextResponse.json({ error: 'Customer is required' }, { status: 400 });
    }

    const count = await db.quote.count();
    const year = new Date().getFullYear();
    const quoteNumber = `QTE-${year}-${String(count + 1).padStart(4, '0')}`;

    const qty = Math.max(1, Number(body.quantity || 1));
    const quotedAmount = Number(body.grandTotal || 0);
    const estimatedCost = Number(body.estimatedCost || 0);
    const unitPrice = Math.round((quotedAmount / qty) * 100) / 100;

    const created = await db.$transaction(async (tx) => {
      const quote = await tx.quote.create({
        data: {
          quoteNumber,
          customerId: body.customerId,
          validUntil: body.validUntil ? new Date(body.validUntil) : new Date(Date.now() + 14 * 86400000),
          preparedBy: body.preparedBy || 'PrintX Studio BOS',
          deliveryEstimate: body.deliveryEstimate || '3-5 Working Days',
          notes: body.notes || null,
          status: body.status || 'SENT',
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
                name: body.itemName || 'Custom 3D Print Quotation',
                description: body.itemDescription || null,
                quantity: qty,
                unitPrice,
                lineTotal: quotedAmount,
                material: body.material || 'PLA',
              },
            ],
          },
        },
        include: { customer: true, items: true },
      });

      if (body.customRequestId) {
        await tx.customPrintRequest.update({
          where: { id: body.customRequestId },
          data: {
            quoteId: quote.id,
            estimatedPrice: quotedAmount,
            status: quote.status === 'SENT' ? 'QUOTE_SENT' : 'UNDER_REVIEW',
          },
        });
      }

      return quote;
    });

    return NextResponse.json({ success: true, quote: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to create quote' }, { status: 500 });
  }
}
