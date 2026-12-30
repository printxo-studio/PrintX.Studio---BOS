import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeDeactivated = searchParams.get('includeDeactivated') === 'true';

    const customers = await db.customer.findMany({
      where: includeDeactivated ? undefined : { isDeactivated: false },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        customerCode: true,
        name: true,
        company: true,
        customerType: true,
        phone: true,
        email: true,
        address: true,
        city: true,
        state: true,
        pincode: true,
        country: true,
        source: true,
        status: true,
        isDeactivated: true,
        lastActivityAt: true,
        createdAt: true,
        updatedAt: true,
        orders: {
          select: {
            id: true,
            totalAmount: true,
            paymentStatus: true,
            overallStatus: true,
            orderDate: true,
          },
        },
        _count: {
          select: {
            orders: true,
            wishlistItems: true,
            quotes: true,
            reviews: true,
            customPrintRequests: true,
          },
        },
      },
    });

    const enriched = customers.map((c) => {
      const totalSpending = c.orders
        .filter((o) => o.overallStatus !== 'CANCELLED' && o.paymentStatus === 'PAID')
        .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

      const latestOrderDate = c.orders.length > 0
        ? c.orders.reduce((max, o) => (o.orderDate > max ? o.orderDate : max), c.orders[0].orderDate)
        : null;

      return {
        id: c.id,
        customerCode: c.customerCode,
        name: c.name,
        company: c.company,
        customerType: c.customerType,
        phone: c.phone,
        email: c.email,
        city: c.city,
        state: c.state,
        pincode: c.pincode,
        address: c.address,
        source: c.source,
        status: c.status,
        isDeactivated: c.isDeactivated,
        registrationDate: c.createdAt,
        lastActivity: c.lastActivityAt || latestOrderDate || c.updatedAt,
        totalOrders: c._count.orders,
        totalSpending,
        wishlistCount: c._count.wishlistItems,
        quotationCount: c._count.quotes,
        reviewCount: c._count.reviews,
        customRequestCount: c._count.customPrintRequests,
      };
    });

    return NextResponse.json({ success: true, customers: enriched });
  } catch (error: any) {
    console.error('Website customers GET error:', error);
    return NextResponse.json({ error: error.message || 'Failed to load customers' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.name || !body.name.trim()) {
      return NextResponse.json({ error: 'Customer name is required' }, { status: 400 });
    }

    const emailNormalized = body.email ? String(body.email).trim().toLowerCase() : null;
    if (emailNormalized) {
      const existing = await db.customer.findFirst({
        where: { email: { equals: emailNormalized, mode: 'insensitive' } },
      });
      if (existing) {
        return NextResponse.json(
          { error: 'A customer with this email already exists.' },
          { status: 409 }
        );
      }
    }

    const count = await db.customer.count();
    const customerCode = `CUST-${String(count + 1).padStart(3, '0')}`;

    const created = await db.customer.create({
      data: {
        customerCode,
        name: body.name.trim(),
        email: emailNormalized,
        phone: body.phone?.trim() || null,
        company: body.company?.trim() || null,
        customerType: body.customerType || 'B2C',
        address: body.address?.trim() || null,
        city: body.city?.trim() || null,
        state: body.state?.trim() || null,
        pincode: body.pincode?.trim() || null,
        country: body.country || 'India',
        source: body.source || 'Website Storefront',
        status: body.status || 'ACTIVE',
        notes: body.notes || null,
      },
      select: {
        id: true,
        customerCode: true,
        name: true,
        email: true,
        phone: true,
        company: true,
        status: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ success: true, customer: created }, { status: 201 });
  } catch (error: any) {
    console.error('Website customer create error:', error);
    return NextResponse.json({ error: error.message || 'Failed to create customer' }, { status: 500 });
  }
}
