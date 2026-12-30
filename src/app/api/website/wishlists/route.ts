import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [wishlists, orders] = await Promise.all([
      db.wishlistItem.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          customer: {
            select: {
              id: true,
              customerCode: true,
              name: true,
              email: true,
              phone: true,
              orders: {
                select: {
                  id: true,
                  orderNumber: true,
                  totalAmount: true,
                  overallStatus: true,
                  paymentStatus: true,
                  items: { select: { productId: true } },
                },
              },
            },
          },
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
              slug: true,
              category: true,
              materialName: true,
              sellingPrice: true,
              salePrice: true,
              stockQuantity: true,
              isPublished: true,
              imageUrl: true,
            },
          },
        },
      }),
      db.order.findMany({
        where: { overallStatus: { not: 'CANCELLED' } },
        select: {
          id: true,
          customerId: true,
          items: { select: { productId: true, quantity: true } },
        },
      }),
    ]);

    // Count product wishlists & purchase conversions
    const productStats = new Map<
      string,
      {
        productId: string;
        name: string;
        sku: string;
        category: string;
        material: string;
        wishlistCount: number;
        purchaseCount: number;
        convertedWishlists: number;
        stockQuantity: number;
        isPublished: boolean;
        sellingPrice: number;
      }
    >();

    const purchasedByCustomerProduct = new Set<string>();
    const totalPurchasedByProduct = new Map<string, number>();

    for (const o of orders) {
      for (const it of o.items) {
        if (!it.productId) continue;
        purchasedByCustomerProduct.add(`${o.customerId}:${it.productId}`);
        totalPurchasedByProduct.set(
          it.productId,
          (totalPurchasedByProduct.get(it.productId) || 0) + it.quantity
        );
      }
    }

    const categoryMap = new Map<string, number>();
    const materialMap = new Map<string, number>();
    const colorMap = new Map<string, number>();
    let convertedCount = 0;

    const enrichedItems = wishlists.map((w) => {
      const mat = w.preferredMaterial || w.product?.materialName || 'PLA';
      const col = w.preferredColor || 'Default';
      const cat = w.product?.category || 'Uncategorized';

      categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1);
      materialMap.set(mat, (materialMap.get(mat) || 0) + 1);
      colorMap.set(col, (colorMap.get(col) || 0) + 1);

      const converted = Boolean(w.customerId && purchasedByCustomerProduct.has(`${w.customerId}:${w.productId}`));
      if (converted) convertedCount += 1;

      if (w.product) {
        const cur = productStats.get(w.product.id) || {
          productId: w.product.id,
          name: w.product.name,
          sku: w.product.sku,
          category: cat,
          material: mat,
          wishlistCount: 0,
          purchaseCount: totalPurchasedByProduct.get(w.product.id) || 0,
          convertedWishlists: 0,
          stockQuantity: w.product.stockQuantity,
          isPublished: w.product.isPublished,
          sellingPrice: w.product.salePrice ?? w.product.sellingPrice,
        };
        cur.wishlistCount += 1;
        if (converted) cur.convertedWishlists += 1;
        productStats.set(w.product.id, cur);
      }

      const relatedOrders = (w.customer?.orders || []).filter((o) =>
        o.items.some((it) => it.productId === w.productId)
      );

      return {
        id: w.id,
        createdAt: w.createdAt,
        customer: w.customer
          ? {
              id: w.customer.id,
              customerCode: w.customer.customerCode,
              name: w.customer.name,
              email: w.customer.email,
            }
          : null,
        sessionId: w.sessionId,
        product: w.product,
        material: mat,
        color: col,
        converted,
        relatedOrdersCount: relatedOrders.length,
        relatedOrderNumbers: relatedOrders.map((o) => o.orderNumber),
      };
    });

    const productAnalytics = Array.from(productStats.values()).sort(
      (a, b) => b.wishlistCount - a.wishlistCount
    );

    const highInterestLowConversion = productAnalytics.filter(
      (p) => p.wishlistCount >= 1 && p.convertedWishlists === 0
    );

    return NextResponse.json({
      success: true,
      items: enrichedItems,
      summary: {
        totalWishlists: wishlists.length,
        uniqueCustomers: new Set(wishlists.map((w) => w.customerId || w.sessionId).filter(Boolean)).size,
        uniqueProducts: productStats.size,
        convertedCount,
        conversionRatePct:
          wishlists.length > 0 ? Math.round((convertedCount / wishlists.length) * 1000) / 10 : 0,
      },
      mostWishlistedProducts: productAnalytics,
      highInterestLowConversion,
      popularCategories: Array.from(categoryMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
      popularMaterials: Array.from(materialMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
      popularColors: Array.from(colorMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count),
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to load wishlists' }, { status: 500 });
  }
}
