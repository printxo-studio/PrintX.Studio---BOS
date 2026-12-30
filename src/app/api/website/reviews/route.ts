import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const productId = searchParams.get('productId');
    const rating = searchParams.get('rating');
    const status = searchParams.get('status');

    const where: any = {};
    if (productId && productId !== 'ALL') where.productId = productId;
    if (rating && rating !== 'ALL') where.rating = Number(rating);
    if (status && status !== 'ALL') where.status = status;

    const [reviews, products] = await Promise.all([
      db.review.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: {
          product: { select: { id: true, name: true, slug: true, sku: true } },
          customer: { select: { id: true, customerCode: true, name: true, email: true } },
        },
      }),
      db.product.findMany({
        select: { id: true, name: true, slug: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    return NextResponse.json({ success: true, reviews, products });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to load reviews' }, { status: 500 });
  }
}
