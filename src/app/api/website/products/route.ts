import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ensureWebsiteDefaults } from '@/lib/website-seed';
import { normalizeProductColorConfig } from '@/lib/bambu-colors';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensureWebsiteDefaults();
    const [products, categories, materials, colors] = await Promise.all([
      db.product.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          categoryRef: { select: { id: true, name: true, slug: true } },
          variants: { include: { color: true } },
          versions: { orderBy: { createdAt: 'desc' } },
          _count: {
            select: { orderItems: true, wishlistItems: true, reviews: true },
          },
        },
      }),
      db.category.findMany({ orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }] }),
      db.websiteMaterial.findMany({ orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }] }),
      db.websiteColor.findMany({ orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }] }),
    ]);

    return NextResponse.json({
      success: true,
      products,
      categories,
      materials,
      colors,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to load website products' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.name || !body.name.trim()) {
      return NextResponse.json({ error: 'Product name is required' }, { status: 400 });
    }

    const count = await db.product.count();
    const sku = body.sku?.trim() || `PRX-WEB-${String(count + 1).padStart(3, '0')}`;
    const slug = (body.slug?.trim() || body.name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    let categoryName = body.category || 'Desk & Office';
    if (body.categoryId) {
      const cat = await db.category.findUnique({ where: { id: body.categoryId } });
      if (cat) categoryName = cat.name;
    }

    const sellingPrice = Number(body.sellingPrice || 999);
    const salePrice = body.salePrice !== '' && body.salePrice !== null && body.salePrice !== undefined
      ? Number(body.salePrice)
      : null;
    const productionCost = Number(body.productionCost || 250);
    const effectivePrice = salePrice ?? sellingPrice;
    const estimatedMargin =
      effectivePrice > 0
        ? Math.round((((effectivePrice - productionCost) / effectivePrice) * 100) * 10) / 10
        : 0;

    const images = Array.isArray(body.images)
      ? body.images
      : body.imageUrl
      ? [{ url: body.imageUrl, altText: body.name }]
      : [];

    const baseSpecs =
      body.specifications && typeof body.specifications === 'object' && !Array.isArray(body.specifications)
        ? { ...body.specifications }
        : {};
    const colorCfg = normalizeProductColorConfig(
      body.colorConfig ? { colorConfig: body.colorConfig } : baseSpecs,
      body.colorOptions
    );
    baseSpecs.colorConfig = colorCfg;

    const derivedColors =
      colorCfg.mode === 'SINGLE' && colorCfg.singleColorName?.trim()
        ? [colorCfg.singleColorName.trim()]
        : colorCfg.mode === 'MULTICOLOUR'
        ? [colorCfg.multicolourLabel?.trim() || 'Multicolour']
        : [];

    const created = await db.product.create({
      data: {
        sku,
        name: body.name.trim(),
        slug,
        category: categoryName,
        categoryId: body.categoryId || null,
        productType: body.productType || 'STANDARD',
        shortDescription: body.shortDescription || null,
        description: body.description || '',
        sellingPrice,
        salePrice,
        productionCost,
        estimatedMargin,
        stockQuantity: Number(body.stockQuantity ?? 50),
        stockVisibility: body.stockVisibility !== undefined ? Boolean(body.stockVisibility) : true,
        isPublished: body.isPublished !== undefined ? Boolean(body.isPublished) : true,
        isFeatured: Boolean(body.isFeatured),
        status: body.status || 'ACTIVE',
        dimensions: body.dimensions || '120 x 85 x 65 mm',
        materialName: body.materialName || 'PLA',
        allowedMaterials: Array.isArray(body.allowedMaterials) ? body.allowedMaterials : [body.materialName || 'PLA'],
        colorOptions: derivedColors,
        specifications: baseSpecs,
        relatedProductIds: Array.isArray(body.relatedProductIds) ? body.relatedProductIds : [],
        imageUrl: body.imageUrl || images[0]?.url || null,
        images,
        ...(body.stlFileUrl
          ? {
              versions: {
                create: {
                  version: '1.0',
                  revision: 1,
                  changeLog: 'Initial website listing CAD model',
                  stlFileUrl: body.stlFileUrl,
                  active: true,
                },
              },
            }
          : {}),
      },
      include: {
        categoryRef: true,
        variants: true,
        versions: true,
      },
    });

    if (Array.isArray(body.variants) && body.variants.length > 0) {
      await db.productVariant.createMany({
        data: body.variants.map((v: any) => ({
          productId: created.id,
          materialCode: v.materialCode || created.materialName || 'PLA',
          colorId: v.colorId || null,
          colorName: v.colorName,
          colorHex: v.colorHex || null,
          isMulticolour: Boolean(v.isMulticolour),
          priceDelta: Number(v.priceDelta || 0),
          stockQuantity: Number(v.stockQuantity ?? 25),
          isAvailable: v.isAvailable !== undefined ? Boolean(v.isAvailable) : true,
        })),
      });
    }

    return NextResponse.json({ success: true, product: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to create website product' }, { status: 500 });
  }
}
