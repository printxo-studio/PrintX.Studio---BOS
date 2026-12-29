import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSystemSettings } from '@/lib/settings';
import { nextSequentialCode, handlePrismaError } from '@/lib/api-helpers';
import { invalidateNotificationSyncCache } from '@/lib/notifications';

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const order = await db.order.findUnique({
      where: { id: params.id },
      include: {
        items: true,
        customer: true,
        invoices: {
          where: { status: { not: 'CANCELLED' } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Prevent duplicate active invoice creation
    if (order.invoices.length > 0) {
      return NextResponse.json(order.invoices[0], { status: 200 });
    }

    const invoiceNumber = await nextSequentialCode({
      findExisting: () => db.invoice.findMany({ select: { invoiceNumber: true } }),
      field: 'invoiceNumber',
      prefix: 'INV',
      pad: 4,
      includeYear: true,
    });

    const sysSettings = await getSystemSettings();
    const gstEnabled = Boolean(sysSettings.gstEnabled);
    const isIntraState = !order.customer.state || order.customer.state.toLowerCase() === 'karnataka';

    const subtotal = order.subtotal || 0;
    const discountTotal = order.discountTotal || 0;
    const taxableAmount = Math.max(0, subtotal - discountTotal);
    const shippingAmount = order.shippingCost || 0;

    // Recalculate grandTotal accurately when GST is disabled!
    const totalTax = gstEnabled ? Math.max(0, order.taxAmount || 0) : 0;
    const cgstAmount = gstEnabled && isIntraState ? Math.round(totalTax / 2) : 0;
    const sgstAmount = gstEnabled && isIntraState ? totalTax - cgstAmount : 0;
    const igstAmount = gstEnabled && !isIntraState ? totalTax : 0;
    const grandTotal = Math.round((taxableAmount + totalTax + shippingAmount) * 100) / 100;

    const amountPaid = order.paymentStatus === 'PAID' ? grandTotal : 0;
    const balanceDue = Math.max(0, Math.round((grandTotal - amountPaid) * 100) / 100);
    const status =
      balanceDue <= 0 ? 'PAID' : amountPaid > 0 ? 'PARTIALLY_PAID' : 'ISSUED';

    const newInvoice = await db.invoice.create({
      data: {
        invoiceNumber,
        orderId: order.id,
        customerId: order.customerId,
        billingAddress: order.customer.address || order.shippingAddress || null,
        shippingAddress: order.shippingAddress || null,
        gstin: order.customer.gstin || null,
        invoiceDate: new Date(),
        dueDate: new Date(Date.now() + 15 * 86400000),
        subtotal,
        discountTotal,
        taxableAmount,
        cgstAmount,
        sgstAmount,
        igstAmount,
        shippingAmount,
        grandTotal,
        amountPaid,
        balanceDue,
        status,
        items: {
          create: order.items.map((item) => ({
            description: item.name + (item.sku ? ` (${item.sku})` : ''),
            hsnSacCode: '8477',
            quantity: item.quantity,
            rate: item.unitPrice,
            discount: item.discount,
            taxRate: gstEnabled ? item.taxRate : 0,
            amount: item.lineTotal,
          })),
        },
      },
      include: {
        items: true,
        customer: true,
      },
    });

    invalidateNotificationSyncCache();
    return NextResponse.json(newInvoice, { status: 201 });
  } catch (error) {
    return handlePrismaError(error, 'Failed to generate invoice');
  }
}
