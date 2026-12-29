import { db } from '@/lib/db';
import { nextSequentialCode } from '@/lib/api-helpers';

export async function generateGeminiInvoiceForOrder(orderId: string): Promise<any> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: {
      items: { include: { product: true } },
      customer: true,
      invoices: { where: { status: { not: 'CANCELLED' } } },
    },
  });

  if (!order) throw new Error(`Order ${orderId} not found`);

  if (order.invoices && order.invoices.length > 0) {
    return order.invoices[0];
  }

  const invoiceNumber = await nextSequentialCode({
    findExisting: () => db.invoice.findMany({ select: { invoiceNumber: true } }),
    field: 'invoiceNumber',
    prefix: 'INV',
    pad: 4,
    includeYear: true,
  });

  const setting = await db.setting.findUnique({
    where: { key: 'PRINTXO_SYSTEM_CONFIG' },
  });
  let isGstEnabled = false;
  let defaultGstRate = 18;
  if (setting?.value) {
    try {
      const parsed = JSON.parse(setting.value);
      isGstEnabled = parsed.gstEnabled === true;
      if (parsed.defaultGstRate !== undefined && Number.isFinite(Number(parsed.defaultGstRate))) {
        defaultGstRate = Number(parsed.defaultGstRate);
      }
    } catch {}
  }

  const state = (order.customer.state || '').trim().toLowerCase();
  const isIntraState = !state || state === 'karnataka' || state === 'ka';

  const subtotal = order.subtotal || 0;
  const discountTotal = order.discountTotal || 0;
  const taxableAmount = Math.max(0, subtotal - discountTotal);

  const totalTax = isGstEnabled
    ? (order.taxAmount > 0 ? order.taxAmount : Math.round(taxableAmount * (defaultGstRate / 100)))
    : 0;

  const cgstAmount = isGstEnabled && isIntraState ? Math.round(totalTax / 2) : 0;
  const sgstAmount = isGstEnabled && isIntraState ? totalTax - cgstAmount : 0;
  const igstAmount = isGstEnabled && !isIntraState ? totalTax : 0;
  const grandTotal = taxableAmount + totalTax + (order.shippingCost || 0);

  const amountPaid = order.paymentStatus === 'PAID' ? grandTotal : 0;
  const balanceDue = Math.max(0, grandTotal - amountPaid);
  const status = balanceDue <= 0 ? 'PAID' : amountPaid > 0 ? 'PARTIALLY_PAID' : 'ISSUED';

  const officialNote = isGstEnabled
    ? `Official electronic GST tax invoice for Order ${order.orderNumber}. Complies with HSN 8477 for 3D Additive Polymer Manufacturing.`
    : `Official commercial bill of supply / invoice for Order ${order.orderNumber}. Non-GST supply.`;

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
      shippingAmount: order.shippingCost || 0,
      grandTotal,
      amountPaid,
      balanceDue,
      status,
      notes: officialNote,
      items: {
        create: order.items.map((item) => ({
          description: item.name + (item.sku ? ` [${item.sku}]` : ''),
          hsnSacCode: '8477',
          quantity: item.quantity,
          rate: item.unitPrice,
          discount: item.discount,
          taxRate: isGstEnabled ? (Number.isFinite(item.taxRate) ? item.taxRate : defaultGstRate) : 0,
          amount: item.lineTotal,
        })),
      },
    },
    include: {
      items: true,
      customer: true,
    },
  });

  return newInvoice;
}
