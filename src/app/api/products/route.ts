import { NextResponse } from 'next/server';
import { db, withDbRetry } from '@/lib/db';
import { normalizeProductColorConfig, ProductColorConfig } from '@/lib/bambu-colors';

export const dynamic = 'force-dynamic';

function buildColorPayload(body: any, existingSpecs: any = null) {
  const specsObj =
    existingSpecs && typeof existingSpecs === 'object' && !Array.isArray(existingSpecs)
      ? { ...existingSpecs }
      : {};

  if (body.specifications && typeof body.specifications === 'object' && !Array.isArray(body.specifications)) {
    Object.assign(specsObj, body.specifications);
  }

  let colorConfig: ProductColorConfig;
  if (body.colorConfig && body.colorConfig.mode) {
    colorConfig = normalizeProductColorConfig({ colorConfig: body.colorConfig }, body.colorOptions);
  } else {
    colorConfig = normalizeProductColorConfig(specsObj, body.colorOptions);
  }

  specsObj.colorConfig = colorConfig;

  let colorOptions: string[] = [];
  if (colorConfig.mode === 'SINGLE' && colorConfig.singleColorName?.trim()) {
    colorOptions = [colorConfig.singleColorName.trim()];
  } else if (colorConfig.mode === 'MULTICOLOUR') {
    colorOptions = [colorConfig.multicolourLabel?.trim() || 'Multicolour'];
  } else {
    colorOptions = [];
  }

  return { specifications: specsObj, colorOptions };
}

export async function GET() {
  try {
    const products = await withDbRetry(() =>
      db.product.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          versions: {
            orderBy: { createdAt: 'desc' },
          },
          designFiles: {
            orderBy: { createdAt: 'desc' },
          },
          _count: {
            select: { orderItems: true, printJobs: true, inspections: true },
          },
        },
      })
    );
    return NextResponse.json(products);
  } catch (error) {
    console.error('Products fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch products' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const count = await db.product.count();
    const sku = body.sku || `PRX-PROD-${String(count + 1).padStart(3, '0')}`;
    const slug = (body.slug?.trim() || body.name || sku)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const sellingPrice = parseFloat(body.sellingPrice) || 0;
    const productionCost = parseFloat(body.productionCost) || 0;
    const estimatedMargin =
      sellingPrice > 0 ? Math.round(((sellingPrice - productionCost) / sellingPrice) * 1000) / 10 : 0;

    const { specifications, colorOptions } = buildColorPayload(body);

    const newProduct = await db.product.create({
      data: {
        sku,
        name: body.name,
        slug: `${slug}-${Date.now().toString().slice(-4)}`,
        category: body.category || 'Functional',
        productType: body.productType || 'STANDARD',
        description: body.description || null,
        status: body.status || 'ACTIVE',
        currentVersion: '1.0',
        isPublished: body.isPublished !== undefined ? Boolean(body.isPublished) : false,
        dimensions: body.dimensions || null,
        imageUrl: body.imageUrl || null,

        // Manufacturing Defaults (Section 12)
        materialName: body.materialName || 'PLA',
        allowedMaterials: Array.isArray(body.allowedMaterials)
          ? body.allowedMaterials
          : [body.materialName || 'PLA'],
        colorOptions,
        specifications,
        recommendedPrinter: body.recommendedPrinter || null,
        nozzleSize: parseFloat(body.nozzleSize) || 0.4,
        layerHeight: parseFloat(body.layerHeight) || 0.2,
        infillPercent: parseInt(body.infillPercent) || 20,
        wallCount: parseInt(body.wallCount) || 3,
        supportRequired: body.supportRequired === true,
        standardPrintTimeHours: parseFloat(body.standardPrintTimeHours) || 0,
        standardFilamentGrams: parseFloat(body.standardFilamentGrams) || 0,

        // Commercials
        sellingPrice,
        productionCost,
        estimatedMargin,

        // Auto-create Initial Version 1.0 (Section 12)
        versions: {
          create: {
            version: '1.0',
            revision: 1,
            changeLog: 'Initial standard production release',
            stlFileUrl: body.stlFileUrl || null,
            threeMfUrl: body.threeMfUrl || null,
            stepFileUrl: body.stepFileUrl || null,
            cadFileUrl: body.cadFileUrl || null,
            active: true,
          },
        },
        ...(body.stlFileUrl
          ? {
              designFiles: {
                create: {
                  fileName: body.stlFileName || `${sku}_v1.0.stl`,
                  fileType: 'STL',
                  fileUrl: body.stlFileUrl,
                  fileSize: body.stlFileSize ? parseInt(body.stlFileSize) : null,
                  version: '1.0',
                  approval: 'PRODUCTION',
                },
              },
            }
          : {}),
      },
      include: {
        versions: true,
        designFiles: true,
      },
    });

    return NextResponse.json(newProduct, { status: 201 });
  } catch (error) {
    console.error('Product creation error:', error);
    return NextResponse.json({ error: 'Failed to create product' }, { status: 500 });
  }
}
