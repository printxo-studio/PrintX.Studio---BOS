import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ensureWebsiteDefaults } from '@/lib/website-seed';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensureWebsiteDefaults();
    const categories = await db.category.findMany({
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        _count: { select: { products: true, children: true } },
      },
    });
    return NextResponse.json({ success: true, categories });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to load categories' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.name || !body.name.trim()) {
      return NextResponse.json({ error: 'Category name is required' }, { status: 400 });
    }

    const slug = (body.slug || body.name)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const existing = await db.category.findUnique({ where: { slug } });
    if (existing) {
      return NextResponse.json({ error: `Category with slug "${slug}" already exists.` }, { status: 409 });
    }

    const created = await db.category.create({
      data: {
        name: body.name.trim(),
        slug,
        description: body.description || null,
        imageUrl: body.imageUrl || null,
        displayOrder: Number(body.displayOrder || 0),
        parentId: body.parentId || null,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
        seoTitle: body.seoTitle || null,
        seoDescription: body.seoDescription || null,
      },
    });

    return NextResponse.json({ success: true, category: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to create category' }, { status: 500 });
  }
}
