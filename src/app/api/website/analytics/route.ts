import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

function getCutoff(range: string | null): Date | null {
  if (!range || range === 'all') return null;
  const now = new Date();
  if (range === '7d') return new Date(now.getTime() - 7 * 86400000);
  if (range === '30d') return new Date(now.getTime() - 30 * 86400000);
  if (range === '90d') return new Date(now.getTime() - 90 * 86400000);
  return null;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const range = searchParams.get('range') || 'all';
    const cutoff = getCutoff(range);
    const dateWhere = cutoff ? { gte: cutoff } : undefined;

    const [
      customers,
      products,
      orders,
      wishlists,
      customRequests,
      quotes,
      activities,
      payments,
    ] = await Promise.all([
      db.customer.findMany({
        where: { isDeactivated: false },
        select: {
          id: true,
          name: true,
          email: true,
          customerType: true,
          createdAt: true,
          lastActivityAt: true,
        },
      }),
      db.product.findMany({
        select: {
          id: true,
          name: true,
          sku: true,
          category: true,
          materialName: true,
          sellingPrice: true,
          salePrice: true,
          viewCount: true,
          stockQuantity: true,
          isPublished: true,
        },
      }),
      db.order.findMany({
        where: dateWhere ? { orderDate: dateWhere } : undefined,
        include: {
          items: { include: { product: { select: { id: true, name: true, category: true, materialName: true } } } },
          customer: { select: { id: true, name: true } },
        },
        orderBy: { orderDate: 'asc' },
      }),
      db.wishlistItem.findMany({
        where: dateWhere ? { createdAt: dateWhere } : undefined,
        include: {
          product: { select: { id: true, name: true, category: true, materialName: true } },
        },
      }),
      db.customPrintRequest.findMany({
        where: dateWhere ? { createdAt: dateWhere } : undefined,
        include: { files: true, quote: true },
      }),
      db.quote.findMany({
        where: dateWhere ? { date: dateWhere } : undefined,
        select: { id: true, status: true, grandTotal: true, date: true },
      }),
      db.websiteActivity.findMany({
        where: dateWhere ? { createdAt: dateWhere } : undefined,
        select: {
          id: true,
          eventType: true,
          customerId: true,
          sessionId: true,
          productId: true,
          categorySlug: true,
          material: true,
          color: true,
          createdAt: true,
        },
      }),
      db.payment.findMany({
        where: dateWhere ? { paymentDate: dateWhere } : undefined,
        select: { id: true, amount: true, status: true, paymentMethod: true, paymentDate: true },
      }),
    ]);

    const productMap = new Map(products.map((p) => [p.id, p]));

    // 1. CUSTOMER ANALYTICS (Measured from Customer & Order records)
    const filteredCustomers = cutoff ? customers.filter((c) => c.createdAt >= cutoff) : customers;
    const customerOrderCounts = new Map<string, { orders: number; spend: number; name: string }>();
    for (const o of orders) {
      if (o.overallStatus === 'CANCELLED') continue;
      const cur = customerOrderCounts.get(o.customerId) || {
        orders: 0,
        spend: 0,
        name: o.customer?.name || 'Customer',
      };
      cur.orders += 1;
      if (o.paymentStatus === 'PAID') cur.spend += o.totalAmount;
      customerOrderCounts.set(o.customerId, cur);
    }
    const orderingCustomers = Array.from(customerOrderCounts.values());
    const returningCustomers = orderingCustomers.filter((c) => c.orders >= 2).length;
    const retentionRatePct =
      orderingCustomers.length > 0
        ? Math.round((returningCustomers / orderingCustomers.length) * 1000) / 10
        : 0;
    const avgPurchaseFrequency =
      orderingCustomers.length > 0
        ? Math.round((orderingCustomers.reduce((s, c) => s + c.orders, 0) / orderingCustomers.length) * 100) / 100
        : 0;
    const totalPaidSpend = orderingCustomers.reduce((s, c) => s + c.spend, 0);
    const avgCustomerSpend =
      orderingCustomers.length > 0 ? Math.round(totalPaidSpend / orderingCustomers.length) : 0;

    // Customer growth timeline
    const custTimelineMap = new Map<string, number>();
    for (const c of filteredCustomers) {
      const m = c.createdAt.toISOString().slice(0, 10);
      custTimelineMap.set(m, (custTimelineMap.get(m) || 0) + 1);
    }
    const customerGrowth = Array.from(custTimelineMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Segmentation
    const segments = [
      { segment: 'Repeat Buyers (2+ orders)', count: returningCustomers },
      { segment: 'One-Time Buyers', count: orderingCustomers.filter((c) => c.orders === 1).length },
      {
        segment: 'Registered Browsers (0 orders)',
        count: Math.max(0, customers.length - orderingCustomers.length),
      },
    ];

    // 2. PRODUCT & CATEGORY ANALYTICS
    const prodMetrics = new Map<
      string,
      {
        id: string;
        name: string;
        sku: string;
        category: string;
        views: number;
        wishlists: number;
        purchases: number;
        revenue: number;
      }
    >();
    for (const p of products) {
      prodMetrics.set(p.id, {
        id: p.id,
        name: p.name,
        sku: p.sku,
        category: p.category || 'Uncategorized',
        views: p.viewCount || 0,
        wishlists: 0,
        purchases: 0,
        revenue: 0,
      });
    }
    for (const w of wishlists) {
      const m = prodMetrics.get(w.productId);
      if (m) m.wishlists += 1;
    }

    const catPerfMap = new Map<string, { category: string; unitsSold: number; revenue: number; wishlists: number }>();
    const materialPerfMap = new Map<string, { material: string; orders: number; units: number; revenue: number; customRequests: number; wishlists: number }>();
    const colorPerfMap = new Map<string, { color: string; orders: number; customRequests: number; wishlists: number; multicolour: number }>();

    for (const o of orders) {
      if (o.overallStatus === 'CANCELLED') continue;
      const isPaid = o.paymentStatus === 'PAID';
      for (const it of o.items) {
        const prod = it.productId ? productMap.get(it.productId) : null;
        const cat = prod?.category || it.product?.category || 'Custom / Other';
        const mat = it.selectedMaterial || prod?.materialName || it.product?.materialName || 'PLA';
        const col = it.selectedColor || 'Default';

        if (it.productId && prodMetrics.has(it.productId)) {
          const pm = prodMetrics.get(it.productId)!;
          pm.purchases += it.quantity;
          if (isPaid) pm.revenue += it.lineTotal;
        }

        const cp = catPerfMap.get(cat) || { category: cat, unitsSold: 0, revenue: 0, wishlists: 0 };
        cp.unitsSold += it.quantity;
        if (isPaid) cp.revenue += it.lineTotal;
        catPerfMap.set(cat, cp);

        const mp = materialPerfMap.get(mat) || { material: mat, orders: 0, units: 0, revenue: 0, customRequests: 0, wishlists: 0 };
        mp.orders += 1;
        mp.units += it.quantity;
        if (isPaid) mp.revenue += it.lineTotal;
        materialPerfMap.set(mat, mp);

        const clp = colorPerfMap.get(col) || { color: col, orders: 0, customRequests: 0, wishlists: 0, multicolour: 0 };
        clp.orders += it.quantity;
        colorPerfMap.set(col, clp);
      }
    }

    for (const w of wishlists) {
      const cat = w.product?.category || 'Uncategorized';
      const mat = w.preferredMaterial || w.product?.materialName || 'PLA';
      const col = w.preferredColor || 'Default';
      const cp = catPerfMap.get(cat) || { category: cat, unitsSold: 0, revenue: 0, wishlists: 0 };
      cp.wishlists += 1;
      catPerfMap.set(cat, cp);

      const mp = materialPerfMap.get(mat) || { material: mat, orders: 0, units: 0, revenue: 0, customRequests: 0, wishlists: 0 };
      mp.wishlists += 1;
      materialPerfMap.set(mat, mp);

      const clp = colorPerfMap.get(col) || { color: col, orders: 0, customRequests: 0, wishlists: 0, multicolour: 0 };
      clp.wishlists += 1;
      colorPerfMap.set(col, clp);
    }

    // 3. CUSTOM PRINTING ANALYTICS
    const fileFormatMap = new Map<string, number>();
    let multicolourRequestCount = 0;
    let modelFreeRequestCount = 0;
    for (const cr of customRequests) {
      if (!cr.hasModel) modelFreeRequestCount += 1;
      if (cr.multicolourRequired) multicolourRequestCount += 1;

      const mat = cr.preferredMaterial || 'PLA';
      const mp = materialPerfMap.get(mat) || { material: mat, orders: 0, units: 0, revenue: 0, customRequests: 0, wishlists: 0 };
      mp.customRequests += 1;
      materialPerfMap.set(mat, mp);

      const col = cr.preferredColor || 'Unspecified';
      const clp = colorPerfMap.get(col) || { color: col, orders: 0, customRequests: 0, wishlists: 0, multicolour: 0 };
      clp.customRequests += 1;
      if (cr.multicolourRequired) clp.multicolour += 1;
      colorPerfMap.set(col, clp);

      for (const f of cr.files) {
        const fmt = (f.fileFormat || 'unknown').toUpperCase();
        fileFormatMap.set(fmt, (fileFormatMap.get(fmt) || 0) + 1);
      }
    }

    const acceptedQuotes = quotes.filter((q) => ['ACCEPTED', 'CONVERTED'].includes(q.status));
    const quoteAcceptanceRatePct =
      quotes.length > 0 ? Math.round((acceptedQuotes.length / quotes.length) * 1000) / 10 : 0;
    const avgQuoteValue =
      quotes.length > 0
        ? Math.round(quotes.reduce((s, q) => s + (q.grandTotal || 0), 0) / quotes.length)
        : 0;
    const customConverted = customRequests.filter((cr) => Boolean(cr.orderId)).length;
    const customConversionRatePct =
      customRequests.length > 0
        ? Math.round((customConverted / customRequests.length) * 1000) / 10
        : 0;

    // 4. SALES ANALYTICS (Only paid, non-cancelled orders count toward revenue!)
    const nonCancelledOrders = orders.filter((o) => o.overallStatus !== 'CANCELLED');
    const paidOrders = nonCancelledOrders.filter((o) => o.paymentStatus === 'PAID');
    const cancelledOrdersCount = orders.filter((o) => o.overallStatus === 'CANCELLED').length;
    const totalSalesRevenue = paidOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
    const averageOrderValue = paidOrders.length > 0 ? Math.round(totalSalesRevenue / paidOrders.length) : 0;
    const cancellationRatePct =
      orders.length > 0 ? Math.round((cancelledOrdersCount / orders.length) * 1000) / 10 : 0;

    const paymentDistMap = new Map<string, { status: string; count: number; amount: number }>();
    for (const o of orders) {
      const cur = paymentDistMap.get(o.paymentStatus) || { status: o.paymentStatus, count: 0, amount: 0 };
      cur.count += 1;
      cur.amount += o.totalAmount;
      paymentDistMap.set(o.paymentStatus, cur);
    }

    const salesTrendMap = new Map<string, { date: string; revenue: number; orders: number }>();
    for (const o of paidOrders) {
      const day = o.orderDate.toISOString().slice(0, 10);
      const cur = salesTrendMap.get(day) || { date: day, revenue: 0, orders: 0 };
      cur.revenue += o.totalAmount;
      cur.orders += 1;
      salesTrendMap.set(day, cur);
    }

    // Funnel / Abandonment from tracked WebsiteActivity
    const funnelCounts = {
      productViews: activities.filter((a) => a.eventType === 'PRODUCT_VIEW').length,
      cartAdds: activities.filter((a) => a.eventType === 'CART_ADD').length,
      checkoutStarts: activities.filter((a) => a.eventType === 'CHECKOUT_START').length,
      completedOrders: paidOrders.length,
    };

    // Wishlist-to-purchase conversion
    const wishlistByDateMap = new Map<string, number>();
    for (const w of wishlists) {
      const day = w.createdAt.toISOString().slice(0, 10);
      wishlistByDateMap.set(day, (wishlistByDateMap.get(day) || 0) + 1);
    }

    const allProdMetrics = Array.from(prodMetrics.values());
    const highInterestLowConv = allProdMetrics.filter((p) => (p.wishlists > 0 || p.views > 3) && p.purchases === 0);

    const materialList = Array.from(materialPerfMap.values()).sort(
      (a, b) => b.units + b.customRequests + b.wishlists - (a.units + a.customRequests + a.wishlists)
    );
    const colorList = Array.from(colorPerfMap.values()).sort(
      (a, b) => b.orders + b.customRequests + b.wishlists - (a.orders + a.customRequests + a.wishlists)
    );
    const categoryList = Array.from(catPerfMap.values()).sort((a, b) => b.revenue + b.unitsSold * 100 - (a.revenue + a.unitsSold * 100));

    // 5. 10 BUSINESS DEVELOPMENT INSIGHTS (explicitly tagging measured vs calculated)
    const insights = [
      {
        question: '1. What products should we develop next?',
        basis: 'Measured from custom print requests & high-wishlist items',
        finding:
          customRequests.length > 0
            ? `Top custom titles include: ${customRequests.slice(0, 3).map((c) => c.projectTitle).join(', ')}.`
            : highInterestLowConv.length > 0
            ? `Expand variants around high-interest items like ${highInterestLowConv.slice(0, 2).map((p) => p.name).join(', ')}.`
            : 'Insufficient custom/wishlist volume yet to project new SKUs.',
      },
      {
        question: '2. Which materials should we stock more frequently?',
        basis: 'Measured across orders, custom requests & wishlists',
        finding: materialList[0]
          ? `${materialList[0].material} leads demand (${materialList[0].units} sold units, ${materialList[0].customRequests} custom requests).`
          : 'No material demand records yet.',
      },
      {
        question: '3. Which colours are most popular?',
        basis: 'Measured from selected order, custom & wishlist colours',
        finding: colorList[0]
          ? `${colorList[0].color} is #1 (${colorList[0].orders} orders, ${colorList[0].customRequests} custom requests).`
          : 'No colour selection data recorded yet.',
      },
      {
        question: '4. Which product categories have the highest demand?',
        basis: 'Measured by units sold, revenue & wishlists',
        finding: categoryList[0]
          ? `${categoryList[0].category} leads (${categoryList[0].unitsSold} units sold, ₹${Math.round(categoryList[0].revenue).toLocaleString('en-IN')}).`
          : 'No category demand recorded yet.',
      },
      {
        question: '5. What are customers interested in but unable to purchase?',
        basis: 'Measured from out-of-stock / low-stock wishlisted items & model-free custom requests',
        finding: `${products.filter((p) => p.stockQuantity <= 0).length} published products are out of stock; ${modelFreeRequestCount} customers requested custom parts without a 3D model.`,
      },
      {
        question: '6. Which products receive many wishlist additions but few purchases?',
        basis: 'Measured wishlist vs purchase gap',
        finding:
          highInterestLowConv.length > 0
            ? highInterestLowConv.slice(0, 3).map((p) => `${p.name} (${p.wishlists} wishlists, 0 orders)`).join('; ')
            : 'No high-wishlist / zero-purchase gap detected.',
      },
      {
        question: '7. Which custom printing services have the highest demand?',
        basis: 'Measured from CustomPrintRequest records',
        finding:
          customRequests.length > 0
            ? `${customRequests.length} total requests (${multicolourRequestCount} multicolour, ${modelFreeRequestCount} design-assisted).`
            : 'No custom printing requests submitted yet.',
      },
      {
        question: '8. What are customers repeatedly requesting?',
        basis: 'Measured from custom print intended use & finishes',
        finding:
          customRequests.length > 0
            ? Array.from(new Set(customRequests.map((c) => `${c.preferredMaterial} (${c.intendedUse || 'General'})`))).slice(0, 3).join(' • ')
            : 'No repeated custom patterns yet.',
      },
      {
        question: '9. Where are customers abandoning their purchase journey?',
        basis: 'Measured funnel events (View → Cart → Checkout → Paid Order)',
        finding: `Views: ${funnelCounts.productViews} → Cart Adds: ${funnelCounts.cartAdds} → Checkout Starts: ${funnelCounts.checkoutStarts} → Completed Orders: ${funnelCounts.completedOrders}.`,
      },
      {
        question: '10. What opportunities exist for new product development?',
        basis: 'Calculated estimate from demand gaps & repeat custom requests',
        finding:
          multicolourRequestCount > 0
            ? `Multicolour demand (${multicolourRequestCount} requests) suggests adding ready-made multicolour SKUs.`
            : 'Track ongoing custom requests and wishlists to identify standardized product candidates.',
      },
    ];

    return NextResponse.json({
      success: true,
      range,
      customerAnalytics: {
        totalCustomers: customers.length,
        newCustomersInRange: filteredCustomers.length,
        returningCustomers,
        retentionRatePct,
        avgPurchaseFrequency,
        avgCustomerSpend,
        customerGrowth,
        segments,
      },
      productAnalytics: {
        mostViewed: [...allProdMetrics].sort((a, b) => b.views - a.views).slice(0, 8),
        mostWishlisted: [...allProdMetrics].sort((a, b) => b.wishlists - a.wishlists).slice(0, 8),
        mostPurchased: [...allProdMetrics].sort((a, b) => b.purchases - a.purchases).slice(0, 8),
        lowSales: [...allProdMetrics].sort((a, b) => a.purchases - b.purchases).slice(0, 8),
        highInterestLowConversion: highInterestLowConv,
        categoryPerformance: categoryList,
      },
      materialAnalytics: {
        materials: materialList,
      },
      colorAnalytics: {
        colors: colorList,
        multicolourRequests: multicolourRequestCount,
      },
      wishlistAnalytics: {
        totalAdditions: wishlists.length,
        timeline: Array.from(wishlistByDateMap.entries())
          .map(([date, count]) => ({ date, count }))
          .sort((a, b) => a.date.localeCompare(b.date)),
        highInterestLowConversion: highInterestLowConv,
      },
      customPrintingAnalytics: {
        totalRequests: customRequests.length,
        modelFreeRequests: modelFreeRequestCount,
        multicolourRequests: multicolourRequestCount,
        fileFormats: Array.from(fileFormatMap.entries()).map(([format, count]) => ({ format, count })),
        quoteAcceptanceRatePct,
        customConversionRatePct,
        avgQuoteValue,
      },
      salesAnalytics: {
        totalRevenue: totalSalesRevenue,
        paidOrdersCount: paidOrders.length,
        totalOrdersCount: orders.length,
        averageOrderValue,
        cancellationRatePct,
        repeatPurchaseCustomers: returningCustomers,
        paymentDistribution: Array.from(paymentDistMap.values()),
        salesTrend: Array.from(salesTrendMap.values()),
        paymentsRecordedCount: payments.filter((p) => p.status === 'CONFIRMED').length,
      },
      funnel: funnelCounts,
      businessDevelopmentInsights: insights,
    });
  } catch (error: any) {
    console.error('Website analytics error:', error);
    return NextResponse.json({ error: error.message || 'Failed to compute website analytics' }, { status: 500 });
  }
}
