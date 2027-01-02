import { NextResponse } from 'next/server';
import { db, withDbRetry } from '@/lib/db';
import { ensureWebsiteDefaults } from '@/lib/website-seed';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensureWebsiteDefaults();
    const [materials, colors, links, bosMaterials, spools, stockRow] = await withDbRetry(() =>
      Promise.all([
        db.websiteMaterial.findMany({
          orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
          include: {
            colorLinks: {
              include: { color: true },
            },
          },
        }),
        db.websiteColor.findMany({
          orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
          include: {
            materialLinks: {
              include: { material: true },
            },
          },
        }),
        db.websiteColorMaterial.findMany({
          include: { material: true, color: true },
        }),
        db.material.findMany({ orderBy: { code: 'asc' } }),
        db.filamentSpool.findMany({
          select: { id: true, material: true, color: true, colorHex: true, currentWeightG: true, status: true },
        }),
        db.setting.findUnique({ where: { key: 'CUSTOM_COLOR_STOCK_MAP' } }),
      ])
    );

    let customColorStock: Record<string, 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK'> = {};
    if (stockRow?.value) {
      try {
        customColorStock = JSON.parse(stockRow.value);
      } catch {}
    }

    return NextResponse.json({
      success: true,
      materials,
      colors,
      compatibilityLinks: links,
      bosMaterials,
      spools,
      customColorStock,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to load materials & colours' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = body.action;

    if (action === 'UPSERT_MATERIAL') {
      const code = String(body.code || '').trim().toUpperCase();
      if (!code || !body.name) {
        return NextResponse.json({ error: 'Material code and name are required.' }, { status: 400 });
      }
      const material = await db.websiteMaterial.upsert({
        where: { code },
        update: {
          name: body.name.trim(),
          description: body.description || null,
          properties: body.properties || null,
          imageUrl: body.imageUrl || null,
          additionalCharge: Number(body.additionalCharge || 0),
          priceMultiplier: Number(body.priceMultiplier || 1.0),
          supportsMulticolour: Boolean(body.supportsMulticolour),
          isAvailable: body.isAvailable !== undefined ? Boolean(body.isAvailable) : true,
          displayOrder: Number(body.displayOrder || 0),
          isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
        },
        create: {
          code,
          name: body.name.trim(),
          description: body.description || null,
          properties: body.properties || null,
          imageUrl: body.imageUrl || null,
          additionalCharge: Number(body.additionalCharge || 0),
          priceMultiplier: Number(body.priceMultiplier || 1.0),
          supportsMulticolour: Boolean(body.supportsMulticolour),
          isAvailable: body.isAvailable !== undefined ? Boolean(body.isAvailable) : true,
          displayOrder: Number(body.displayOrder || 0),
          isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
        },
      });
      return NextResponse.json({ success: true, material });
    }

    if (action === 'UPSERT_COLOR') {
      const name = String(body.name || '').trim();
      const code = String(body.code || name)
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '-');
      if (!name) {
        return NextResponse.json({ error: 'Colour name is required.' }, { status: 400 });
      }
      const color = await db.websiteColor.upsert({
        where: { code },
        update: {
          name,
          hexCode: body.hexCode || '#171617',
          previewUrl: body.previewUrl || null,
          isMulticolour: Boolean(body.isMulticolour),
          multicolourHexes: body.multicolourHexes || null,
          isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
          displayOrder: Number(body.displayOrder || 0),
        },
        create: {
          name,
          code,
          hexCode: body.hexCode || '#171617',
          previewUrl: body.previewUrl || null,
          isMulticolour: Boolean(body.isMulticolour),
          multicolourHexes: body.multicolourHexes || null,
          isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
          displayOrder: Number(body.displayOrder || 0),
        },
      });
      return NextResponse.json({ success: true, color });
    }

    if (action === 'TOGGLE_COMPATIBILITY') {
      const { materialId, colorId, isAvailable, additionalCharge } = body;
      if (!materialId || !colorId) {
        return NextResponse.json({ error: 'materialId and colorId required.' }, { status: 400 });
      }

      if (isAvailable === false && body.remove) {
        await db.websiteColorMaterial.deleteMany({
          where: { materialId, colorId },
        });
        return NextResponse.json({ success: true, removed: true });
      }

      const link = await db.websiteColorMaterial.upsert({
        where: { materialId_colorId: { materialId, colorId } },
        update: {
          isAvailable: isAvailable !== undefined ? Boolean(isAvailable) : true,
          ...(additionalCharge !== undefined && { additionalCharge: Number(additionalCharge) || 0 }),
        },
        create: {
          materialId,
          colorId,
          isAvailable: isAvailable !== undefined ? Boolean(isAvailable) : true,
          additionalCharge: Number(additionalCharge || 0),
        },
      });
      return NextResponse.json({ success: true, link });
    }

    if (action === 'SET_CUSTOM_COLOR_STOCK') {
      const code = String(body.code || '').trim();
      const stockStatus = body.stockStatus as 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
      if (!code || !['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'].includes(stockStatus)) {
        return NextResponse.json({ error: 'Valid code and stockStatus required.' }, { status: 400 });
      }
      const existing = await db.setting.findUnique({ where: { key: 'CUSTOM_COLOR_STOCK_MAP' } });
      let currentMap: Record<string, string> = {};
      if (existing?.value) {
        try {
          currentMap = JSON.parse(existing.value);
        } catch {}
      }
      currentMap[code] = stockStatus;
      await db.setting.upsert({
        where: { key: 'CUSTOM_COLOR_STOCK_MAP' },
        update: { category: 'WEBSITE', value: JSON.stringify(currentMap) },
        create: {
          key: 'CUSTOM_COLOR_STOCK_MAP',
          category: 'WEBSITE',
          description: 'BOS custom Bambu Lab colour stock availability for website custom prints',
          value: JSON.stringify(currentMap),
        },
      });
      return NextResponse.json({ success: true, customColorStock: currentMap });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update material/colour' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');
    const id = searchParams.get('id');
    if (!id || !type) {
      return NextResponse.json({ error: 'type and id required' }, { status: 400 });
    }
    if (type === 'material') {
      await db.websiteMaterial.delete({ where: { id } });
      return NextResponse.json({ success: true });
    }
    if (type === 'color') {
      await db.websiteColor.delete({ where: { id } });
      return NextResponse.json({ success: true });
    }
    return NextResponse.json({ error: 'Invalid type' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to delete' }, { status: 500 });
  }
}
