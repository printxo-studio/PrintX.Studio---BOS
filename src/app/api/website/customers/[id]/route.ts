import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const customer = await db.customer.findUnique({
      where: { id: params.id },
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
        gstin: true,
        source: true,
        rating: true,
        status: true,
        isDeactivated: true,
        lastActivityAt: true,
        notes: true,
        createdAt: true,
        updatedAt: true,
        wishlistItems: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                slug: true,
                category: true,
                materialName: true,
                sellingPrice: true,
                stockQuantity: true,
                isPublished: true,
                imageUrl: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
        customPrintRequests: {
          include: {
            files: true,
            quote: { select: { id: true, quoteNumber: true, status: true, grandTotal: true } },
            order: { select: { id: true, orderNumber: true, overallStatus: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
        quotes: {
          include: { items: true },
          orderBy: { date: 'desc' },
        },
        orders: {
          include: {
            items: true,
            shipments: true,
            invoices: true,
          },
          orderBy: { orderDate: 'desc' },
        },
        payments: {
          orderBy: { paymentDate: 'desc' },
        },
        reviews: {
          include: {
            product: { select: { id: true, name: true, slug: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
        activities: {
          include: {
            product: { select: { id: true, name: true, sku: true, category: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 50,
        },
      },
    });

    if (!customer) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, customer });
  } catch (error: any) {
    console.error('Customer detail error:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch customer details' }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const updateData: any = {};

    if (body.name !== undefined) updateData.name = String(body.name).trim();
    if (body.phone !== undefined) updateData.phone = body.phone ? String(body.phone).trim() : null;
    if (body.company !== undefined) updateData.company = body.company ? String(body.company).trim() : null;
    if (body.customerType !== undefined) updateData.customerType = body.customerType;
    if (body.address !== undefined) updateData.address = body.address ? String(body.address).trim() : null;
    if (body.city !== undefined) updateData.city = body.city ? String(body.city).trim() : null;
    if (body.state !== undefined) updateData.state = body.state ? String(body.state).trim() : null;
    if (body.pincode !== undefined) updateData.pincode = body.pincode ? String(body.pincode).trim() : null;
    if (body.status !== undefined) updateData.status = body.status;
    if (body.isDeactivated !== undefined) updateData.isDeactivated = Boolean(body.isDeactivated);
    if (body.notes !== undefined) updateData.notes = body.notes;

    const updated = await db.customer.update({
      where: { id: params.id },
      data: updateData,
      select: {
        id: true,
        customerCode: true,
        name: true,
        email: true,
        phone: true,
        company: true,
        customerType: true,
        address: true,
        city: true,
        state: true,
        pincode: true,
        status: true,
        isDeactivated: true,
        notes: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ success: true, customer: updated });
  } catch (error: any) {
    console.error('Customer PATCH error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update customer' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const [orderCount, invoiceCount, paymentCount, quoteCount] = await Promise.all([
      db.order.count({ where: { customerId: params.id } }),
      db.invoice.count({ where: { customerId: params.id } }),
      db.payment.count({ where: { customerId: params.id } }),
      db.quote.count({ where: { customerId: params.id } }),
    ]);

    const hasFinancialRecords = orderCount + invoiceCount + paymentCount + quoteCount > 0;

    if (hasFinancialRecords) {
      // Safe deactivation preserving financial & operational history
      await db.customer.update({
        where: { id: params.id },
        data: {
          status: 'INACTIVE',
          isDeactivated: true,
        },
      });
      return NextResponse.json({
        success: true,
        deactivated: true,
        message: 'Customer deactivated safely to preserve existing order, quote, and payment records.',
      });
    }

    await db.customer.delete({ where: { id: params.id } });
    return NextResponse.json({
      success: true,
      deleted: true,
      message: 'Customer permanently removed (no linked orders or financial history).',
    });
  } catch (error: any) {
    console.error('Customer DELETE error:', error);
    return NextResponse.json({ error: error.message || 'Failed to remove customer' }, { status: 500 });
  }
}
