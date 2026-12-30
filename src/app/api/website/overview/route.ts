import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ensureWebsiteDefaults } from '@/lib/website-seed';

export const dynamic = 'force-dynamic';

function getStartDate(range: string | null): Date | null {
  if (!range || range === 'all') return null;
  const now = new Date();
  if (range === 'today') return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (range === '7d') return new Date(now.getTime() - 7 * 86400000);
  if (range === '30d') return new Date(now.getTime() - 30 * 86400000);
  if (range === '90d') return new Date(now.getTime() - 90 * 86400000);
  return null;
}

export async function GET(request: Request) {
  try {
    await ensureWebsiteDefaults();
    const { searchParams } = new URL(request.url);
    const range = searchParams.get('range') || 'all';
    const startDate = getStartDate(range);
    const dateWhere = startDate ? { gte: startDate } : undefined;

    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);

    const [
      customers,
      newRegistrations,
      activeCustomers,
      orders,
      quotes,
      customRequests,
      wishlists,
      products,
      reviews,
      activities,
      enquiriesCount,
    ] = await Promise.all([
      db.customer.count({ where: { isDeactivated: false } }),
      db.customer.count({
        where: {
          isDeactivated: false,
          createdAt: dateWhere || { gte: thirtyDaysAgo },
        },
      }),
      db.customer.count({
        where: {
          isDeactivated: false,
          status: 'ACTIVE',
          OR: [
            { lastActivityAt: { gte: thirtyDaysAgo } },
            { orders: { some: {} } },
          ],
        },
      }),
      db.order.findMany({
        where: dateWhere ? { orderDate: dateWhere } : undefined,
        include: {
          items: { include: { product: { select: { name: true, category: true, materialName: true } } } },
          customer: { select: { id: true, name: true, email: true } },
        },
        orderBy: { orderDate: 'desc' },
      }),
      db.quote.findMany({
        where: dateWhere ? { date: dateWhere } : undefined,
        select: { id: true, status: true, grandTotal: true, date: true },
      }),
      db.customPrintRequest.count({
        where: dateWhere ? { createdAt: dateWhere } : undefined,
      }),
      db.wishlistItem.findMany({
        where: dateWhere ? { createdAt: dateWhere } : undefined,
        include: {
          product: { select: { id: true, name: true, category: true, materialName: true, sellingPrice: true } },
          customer: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      db.product.findMany({
        where: { isPublished: true },
        select: { id: true, name: true, sku: true, category: true, materialName: true, viewCount: true, sellingPrice: true },
        orderBy: { viewCount: 'desc' },
      }),
      db.review.findMany({
        where: dateWhere ? { createdAt: dateWhere } : undefined,
        include: { product: { select: { name: true, slug: true } } },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      db.websiteActivity.findMany({
        where: dateWhere ? { createdAt: dateWhere } : undefined,
        include: {
          customer: { select: { id: true, name: true, email: true } },
          product: { select: { id: true, name: true, sku: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      db.websiteEnquiry.count({ where: { status: 'NEW' } }),
    ]);

    const totalOrders = orders.length;
    const pendingOrders = orders.filter((o) =>
      ['DRAFT', 'CONFIRMED', 'IN_PRODUCTION', 'READY'].includes(o.overallStatus)
    ).length;
    const completedOrders = orders.filter((o) =>
      ['DELIVERED', 'COMPLETED'].includes(o.overallStatus)
    ).length;
    const cancelledOrders = orders.filter((o) => o.overallStatus === 'CANCELLED').length;

    const paidOrders = orders.filter(
      (o) => o.overallStatus !== 'CANCELLED' && o.paymentStatus === 'PAID'
    );
    const totalWebsiteRevenue = paidOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    const pendingPayments = orders
      .filter((o) => o.overallStatus !== 'CANCELLED' && o.paymentStatus !== 'PAID')
      .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

    const totalQuotations = quotes.length;
    const pendingQuotations = quotes.filter((q) =>
      ['DRAFT', 'SENT', 'VIEWED', 'NEGOTIATION'].includes(q.status)
    ).length;

    // Most wishlisted products
    const wishlistMap = new Map<string, { id: string; name: string; category: string; count: number }>();
    for (const w of wishlists) {
      if (!w.product) continue;
      const prev = wishlistMap.get(w.product.id) || {
        id: w.product.id,
        name: w.product.name,
        category: w.product.category || 'General',
        count: 0,
      };
      prev.count += 1;
      wishlistMap.set(w.product.id, prev);
    }
    const mostWishlistedProducts = Array.from(wishlistMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    // Most popular categories (from orders + wishlists + products)
    const catStats = new Map<string, { category: string; orders: number; wishlists: number; revenue: number }>();
    for (const o of orders) {
      if (o.overallStatus === 'CANCELLED') continue;
      for (const it of o.items) {
        const cat = it.product?.category || 'Uncategorized';
        const cur = catStats.get(cat) || { category: cat, orders: 0, wishlists: 0, revenue: 0 };
        cur.orders += it.quantity;
        if (o.paymentStatus === 'PAID') cur.revenue += it.lineTotal;
        catStats.set(cat, cur);
      }
    }
    for (const w of wishlists) {
      const cat = w.product?.category || 'Uncategorized';
      const cur = catStats.get(cat) || { category: cat, orders: 0, wishlists: 0, revenue: 0 };
      cur.wishlists += 1;
      catStats.set(cat, cur);
    }
    const popularCategories = Array.from(catStats.values())
      .sort((a, b) => b.orders + b.wishlists - (a.orders + a.wishlists))
      .slice(0, 6);

    // Most popular materials
    const matStats = new Map<string, { material: string; count: number }>();
    for (const o of orders) {
      if (o.overallStatus === 'CANCELLED') continue;
      for (const it of o.items) {
        const mat = it.selectedMaterial || it.product?.materialName || 'PLA';
        const cur = matStats.get(mat) || { material: mat, count: 0 };
        cur.count += it.quantity;
        matStats.set(mat, cur);
      }
    }
    const popularMaterials = Array.from(matStats.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    // Revenue trend by date
    const trendMap = new Map<string, { date: string; revenue: number; orders: number }>();
    for (const o of orders) {
      if (o.overallStatus === 'CANCELLED') continue;
      const day = new Date(o.orderDate).toISOString().slice(0, 10);
      const cur = trendMap.get(day) || { date: day, revenue: 0, orders: 0 };
      cur.orders += 1;
      if (o.paymentStatus === 'PAID') cur.revenue += o.totalAmount;
      trendMap.set(day, cur);
    }
    const revenueTrend = Array.from(trendMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    return NextResponse.json({
      success: true,
      range,
      kpis: {
        totalWebsiteCustomers: customers,
        newRegistrations,
        activeCustomers,
        totalWebsiteOrders: totalOrders,
        pendingOrders,
        completedOrders,
        cancelledOrders,
        totalWebsiteRevenue,
        pendingPayments,
        totalQuotations,
        pendingQuotations,
        customPrintRequests: customRequests,
        wishlistActivityCount: wishlists.length,
        newEnquiriesCount: enquiriesCount,
      },
      mostViewedProducts: products.slice(0, 6),
      mostWishlistedProducts,
      popularCategories,
      popularMaterials,
      recentReviews: reviews,
      recentActivities: activities,
      recentOrders: orders.slice(0, 8),
      revenueTrend,
    });
  } catch (error: any) {
    console.error('Website overview error:', error);
    return NextResponse.json({ error: error.message || 'Failed to load website overview' }, { status: 500 });
  }
}
