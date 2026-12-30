import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const requests = await db.customPrintRequest.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        customer: {
          select: {
            id: true,
            customerCode: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        files: true,
        quote: {
          include: { items: true },
        },
        order: {
          select: {
            id: true,
            orderNumber: true,
            overallStatus: true,
            productionStatus: true,
            shippingStatus: true,
          },
        },
      },
    });

    return NextResponse.json({ success: true, requests });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to load custom requests' }, { status: 500 });
  }
}
