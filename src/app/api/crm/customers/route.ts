import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { nextSequentialCode, handlePrismaError } from '@/lib/api-helpers';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const customers = await db.customer.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { orders: true, quotes: true, complaints: true },
        },
        invoices: {
          where: { status: { notIn: ['CANCELLED', 'DRAFT'] } },
          select: { grandTotal: true, balanceDue: true, status: true },
        },
      },
    });

    const enriched = customers.map(({ invoices, ...c }) => {
      const totalSpend = invoices.reduce((sum, inv) => sum + (inv.grandTotal || 0), 0);
      const outstandingBalance = invoices
        .filter((inv) => ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'].includes(inv.status))
        .reduce((sum, inv) => sum + Math.max(0, inv.balanceDue || 0), 0);
      return {
        ...c,
        totalSpend,
        outstandingBalance,
      };
    });

    return NextResponse.json(enriched);
  } catch (error) {
    return handlePrismaError(error, 'Failed to fetch customers');
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.name || !String(body.name).trim()) {
      return NextResponse.json({ error: 'Customer name is required.' }, { status: 400 });
    }

    const customerCode = await nextSequentialCode({
      findExisting: () => db.customer.findMany({ select: { customerCode: true } }),
      field: 'customerCode',
      prefix: 'CUST',
      pad: 3,
      includeYear: false,
    });

    const newCustomer = await db.customer.create({
      data: {
        customerCode,
        name: String(body.name).trim(),
        company: body.company || null,
        phone: body.phone || null,
        email: body.email || null,
        gstin: body.gstin || null,
        address: body.address || null,
        city: body.city || null,
        state: body.state || 'Karnataka',
        country: body.country || 'India',
        pincode: body.pincode || null,
        customerType: body.customerType || 'B2B',
        source: body.source || null,
        status: body.status || 'ACTIVE',
        notes: body.notes || null,
      },
    });

    return NextResponse.json(newCustomer, { status: 201 });
  } catch (error) {
    return handlePrismaError(error, 'Failed to create customer');
  }
}
