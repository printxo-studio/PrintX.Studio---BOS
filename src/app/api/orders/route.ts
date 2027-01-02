import { NextResponse } from 'next/server';
import { db, withDbRetry, invalidateServerCache } from '@/lib/db';
import { generateGeminiInvoiceForOrder } from '@/lib/gemini';
import { safeFloat, safeInt, safeDate, nextSequentialCode, handlePrismaError } from '@/lib/api-helpers';
import { createNotificationSafe, invalidateNotificationSyncCache } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const orders = await withDbRetry(() =>
      db.order.findMany({
        orderBy: { orderDate: 'desc' },
        include: {
          customer: true,
          items: {
            include: { product: true },
          },
          printJobs: true,
          invoices: true,
          shipments: true,
        },
      })
    );
    return NextResponse.json(orders);
  } catch (error) {
    return handlePrismaError(error, 'Failed to fetch orders');
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    let customerId = body.customerId;

    // Auto-create or resolve Customer from website order
    if (!customerId && body.customer) {
      const email = (body.customer.email || '').trim().toLowerCase();
      let existingCustomer = email
        ? await db.customer.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } })
        : null;
      if (!existingCustomer) {
        const customerCode = await nextSequentialCode({
          findExisting: () => db.customer.findMany({ select: { customerCode: true } }),
          field: 'customerCode',
          prefix: 'CUST',
          pad: 3,
          includeYear: false,
        });
        existingCustomer = await db.customer.create({
          data: {
            customerCode,
            name: body.customer.name || 'Storefront Customer',
            email: email || null,
            phone: body.customer.phone || null,
            address: body.customer.address || null,
            city: body.customer.city || 'Bengaluru',
            state: body.customer.state || 'Karnataka',
            pincode: body.customer.pincode || '560001',
            country: 'India',
            customerType: 'B2C',
            source: 'Website Storefront',
            status: 'ACTIVE',
          },
        });
      }
      customerId = existingCustomer.id;
    }

    if (!customerId) {
      return NextResponse.json({ error: 'Customer is required to create an order.' }, { status: 400 });
    }

    const orderNumber =
      body.orderNumber ||
      (await nextSequentialCode({
        findExisting: () => db.order.findMany({ select: { orderNumber: true } }),
        field: 'orderNumber',
        prefix: 'ORD',
        pad: 4,
        includeYear: true,
      }));

    const itemsInput = Array.isArray(body.items) ? body.items : [];
    const normalizedItems = itemsInput.map((item: any) => {
      const quantity = Math.max(1, safeInt(item.quantity, 1));
      const unitPrice = Math.max(0, safeFloat(item.unitPrice, 0));
      const discount = Math.max(0, safeFloat(item.discount, 0));
      // Preserve explicit 0% taxRate!
      const taxRate = Math.max(0, safeFloat(item.taxRate, 18.0));
      const lineTotal =
        item.lineTotal !== undefined && Number.isFinite(parseFloat(String(item.lineTotal)))
          ? safeFloat(item.lineTotal, 0)
          : Math.max(0, quantity * unitPrice - discount);
      return {
        productId: item.productId || null,
        name: item.name || 'Custom 3D Print Part',
        sku: item.sku || null,
        description: item.description || null,
        quantity,
        unitPrice,
        discount,
        taxRate,
        lineTotal,
      };
    });

    const newOrder = await db.order.create({
      data: {
        orderNumber,
        customerId,
        quoteId: body.quoteId || null,
        orderDate: safeDate(body.orderDate) || new Date(),
        dueDate: safeDate(body.dueDate) || new Date(Date.now() + 7 * 86400000),
        priority: body.priority || 'MEDIUM',
        subtotal: safeFloat(body.subtotal, 0),
        discountTotal: safeFloat(body.discountTotal, 0),
        taxAmount: safeFloat(body.taxAmount, 0),
        shippingCost: safeFloat(body.shippingCost, 0),
        totalAmount: safeFloat(body.totalAmount, 0),
        shippingMethod: body.shippingMethod || null,
        paymentStatus: body.paymentStatus || 'PENDING',
        productionStatus: body.productionStatus || 'PENDING',
        qcStatus: body.qcStatus || 'PENDING',
        shippingStatus: body.shippingStatus || 'PENDING',
        overallStatus: body.overallStatus || 'CONFIRMED',
        shippingAddress: body.shippingAddress || null,
        notes: body.notes || null,
        items: {
          create: normalizedItems,
        },
      },
      include: {
        customer: true,
        items: true,
      },
    });

    // Live notification for new order
    await createNotificationSafe({
      type: 'NEW_ORDER',
      entityType: 'Order',
      entityId: newOrder.id,
      title: `New Order Booked: ${newOrder.orderNumber}`,
      message: `${newOrder.customer?.name || 'Customer'} • ₹${Math.round(newOrder.totalAmount).toLocaleString('en-IN')} (${newOrder.items.length} item${newOrder.items.length === 1 ? '' : 's'}).`,
    });

    // Auto-generate invoice in background
    let generatedInvoice = null;
    try {
      generatedInvoice = await generateGeminiInvoiceForOrder(newOrder.id);
    } catch (invErr) {
      console.warn('Could not auto-generate invoice in background:', invErr);
    }

    invalidateNotificationSyncCache();
    invalidateServerCache('bos:dashboard');
    return NextResponse.json({ ...newOrder, invoice: generatedInvoice }, { status: 201 });
  } catch (error) {
    return handlePrismaError(error, 'Failed to create order');
  }
}
