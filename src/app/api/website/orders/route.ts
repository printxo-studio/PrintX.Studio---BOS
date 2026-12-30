import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const orders = await db.order.findMany({
      orderBy: { orderDate: 'desc' },
      include: {
        customer: {
          select: {
            id: true,
            customerCode: true,
            name: true,
            email: true,
            phone: true,
            city: true,
            state: true,
          },
        },
        quote: {
          select: { id: true, quoteNumber: true, status: true, grandTotal: true },
        },
        items: {
          include: {
            product: {
              select: { id: true, sku: true, name: true, slug: true, materialName: true, imageUrl: true },
            },
          },
        },
        invoices: {
          include: { payments: true },
        },
        shipments: {
          orderBy: { createdAt: 'desc' },
        },
        printJobs: {
          select: { id: true, jobCode: true, status: true, printerId: true },
        },
        customRequests: {
          select: { id: true, requestNumber: true, projectTitle: true, status: true },
        },
      },
    });

    return NextResponse.json({ success: true, orders });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to load orders' }, { status: 500 });
  }
}
