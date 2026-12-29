import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { safeFloat, handlePrismaError } from '@/lib/api-helpers';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const customer = await db.customer.findUnique({
      where: { id: params.id },
      include: {
        orders: {
          orderBy: { orderDate: 'desc' },
          include: { items: true },
        },
        quotes: {
          orderBy: { date: 'desc' },
          include: { items: true },
        },
        invoices: {
          orderBy: { invoiceDate: 'desc' },
          include: { payments: true },
        },
        payments: {
          orderBy: { paymentDate: 'desc' },
        },
        complaints: {
          orderBy: { date: 'desc' },
        },
        tasks: {
          orderBy: { dueDate: 'asc' },
        },
      },
    });

    if (!customer) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
    }

    const totalOrders = customer.orders.length;
    const totalRevenue = customer.invoices
      .filter((inv) => inv.status !== 'CANCELLED' && inv.status !== 'DRAFT')
      .reduce((sum, inv) => sum + (inv.grandTotal || 0), 0);
    const activeOrders = customer.orders.filter((o) => o.overallStatus !== 'CANCELLED');
    const averageOrderValue =
      activeOrders.length > 0
        ? Math.round(activeOrders.reduce((s, o) => s + (o.totalAmount || 0), 0) / activeOrders.length)
        : 0;
    const outstandingBalance = customer.invoices
      .filter((inv) => ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'].includes(inv.status))
      .reduce((sum, inv) => sum + Math.max(0, inv.balanceDue || 0), 0);

    return NextResponse.json({
      ...customer,
      metrics: {
        totalOrders,
        totalRevenue,
        averageOrderValue,
        outstandingBalance,
      },
    });
  } catch (error) {
    return handlePrismaError(error, 'Failed to fetch customer');
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const updated = await db.customer.update({
      where: { id: params.id },
      data: {
        ...(body.name && { name: body.name }),
        ...(body.company !== undefined && { company: body.company }),
        ...(body.phone !== undefined && { phone: body.phone }),
        ...(body.email !== undefined && { email: body.email }),
        ...(body.gstin !== undefined && { gstin: body.gstin }),
        ...(body.address !== undefined && { address: body.address }),
        ...(body.city !== undefined && { city: body.city }),
        ...(body.state !== undefined && { state: body.state }),
        ...(body.country !== undefined && { country: body.country }),
        ...(body.pincode !== undefined && { pincode: body.pincode }),
        ...(body.customerType && { customerType: body.customerType }),
        ...(body.status && { status: body.status }),
        ...(body.rating !== undefined && { rating: safeFloat(body.rating, 5) }),
        ...(body.notes !== undefined && { notes: body.notes }),
      },
    });
    return NextResponse.json(updated);
  } catch (error) {
    return handlePrismaError(error, 'Failed to update customer');
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await db.customer.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handlePrismaError(error, 'Failed to delete customer');
  }
}
