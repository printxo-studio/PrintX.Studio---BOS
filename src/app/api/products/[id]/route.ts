import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { normalizeProductColorConfig, ProductColorConfig } from '@/lib/bambu-colors';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const product = await db.product.findUnique({
      where: { id: params.id },
      include: {
        versions: {
          orderBy: { createdAt: 'desc' },
        },
        designFiles: {
          orderBy: { createdAt: 'desc' },
        },
        printJobs: {
          orderBy: { createdAt: 'desc' },
          include: { printer: true, filamentSpool: true },
        },
        inspections: {
          orderBy: { inspectionDate: 'desc' },
        },
        orderItems: {
          include: { order: true },
        },
      },
    });

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json(product);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch product' }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();

    // Section 12: Release New Revision / Version
    if (body.action === 'NEW_VERSION') {
      const current = await db.product.findUnique({ where: { id: params.id } });
      if (!current) return NextResponse.json({ error: 'Product not found' }, { status: 404 });

      const newVersionString = body.version || `${(parseFloat(current.currentVersion) + 0.1).toFixed(1)}`;
      const currentVersionsCount = await db.productVersion.count({ where: { productId: params.id } });

      // Create historical version record
      await db.productVersion.updateMany({
        where: { productId: params.id, active: true },
        data: { active: false },
      });
      await db.productVersion.create({
        data: {
          productId: params.id,
          version: newVersionString,
          revision: currentVersionsCount + 1,
          changeLog: body.changeLog || 'Engineering design modification & parameter optimization',
          stlFileUrl: body.stlFileUrl || null,
          threeMfUrl: body.threeMfUrl || null,
          stepFileUrl: body.stepFileUrl || null,
          active: true,
        },
      });

      if (body.stlFileUrl) {
        await db.designFile.create({
          data: {
            productId: params.id,
            fileName: body.stlFileName || `${current.sku}_v${newVersionString}.stl`,
            fileType: 'STL',
            fileUrl: body.stlFileUrl,
            fileSize: body.stlFileSize ? parseInt(body.stlFileSize) : null,
            version: newVersionString,
            approval: 'PRODUCTION',
          },
        });
      }

      // Update product current version
      const updatedProduct = await db.product.update({
        where: { id: params.id },
        data: {
          currentVersion: newVersionString,
        },
        include: {
          versions: { orderBy: { createdAt: 'desc' } },
          designFiles: { orderBy: { createdAt: 'desc' } },
        },
      });

      return NextResponse.json(updatedProduct);
    }

    // Normal update
    const current = await db.product.findUnique({
      where: { id: params.id },
      include: { versions: { orderBy: { createdAt: 'desc' } } },
    });
    if (!current) return NextResponse.json({ error: 'Product not found' }, { status: 404 });

    const sellingPrice = body.sellingPrice !== undefined ? parseFloat(body.sellingPrice) : undefined;
    const productionCost = body.productionCost !== undefined ? parseFloat(body.productionCost) : undefined;

    let mergedSpecs: any = undefined;
    let derivedColorOptions: string[] | undefined = body.colorOptions;

    if (body.colorConfig !== undefined || body.specifications !== undefined) {
      const existingSpecs =
        current.specifications && typeof current.specifications === 'object' && !Array.isArray(current.specifications)
          ? { ...(current.specifications as Record<string, any>) }
          : {};
      if (body.specifications && typeof body.specifications === 'object' && !Array.isArray(body.specifications)) {
        Object.assign(existingSpecs, body.specifications);
      }
      if (body.colorConfig && body.colorConfig.mode) {
        const cfg: ProductColorConfig = normalizeProductColorConfig(
          { colorConfig: body.colorConfig },
          body.colorOptions
        );
        existingSpecs.colorConfig = cfg;
        if (cfg.mode === 'SINGLE' && cfg.singleColorName?.trim()) {
          derivedColorOptions = [cfg.singleColorName.trim()];
        } else if (cfg.mode === 'MULTICOLOUR') {
          derivedColorOptions = [cfg.multicolourLabel?.trim() || 'Multicolour'];
        } else {
          derivedColorOptions = [];
        }
      }
      mergedSpecs = existingSpecs;
    }

    const updated = await db.$transaction(async (tx) => {
      const prod = await tx.product.update({
        where: { id: params.id },
        data: {
          ...(body.name && { name: body.name }),
          ...(body.sku && { sku: body.sku }),
          ...(body.category && { category: body.category }),
          ...(body.description !== undefined && { description: body.description }),
          ...(body.status && { status: body.status }),
          ...(body.materialName && { materialName: body.materialName }),
          ...(body.recommendedPrinter !== undefined && { recommendedPrinter: body.recommendedPrinter }),
          ...(body.nozzleSize !== undefined && { nozzleSize: parseFloat(body.nozzleSize) }),
          ...(body.layerHeight !== undefined && { layerHeight: parseFloat(body.layerHeight) }),
          ...(body.infillPercent !== undefined && { infillPercent: parseInt(body.infillPercent) }),
          ...(body.wallCount !== undefined && { wallCount: parseInt(body.wallCount) }),
          ...(body.standardPrintTimeHours !== undefined && { standardPrintTimeHours: parseFloat(body.standardPrintTimeHours) }),
          ...(body.standardFilamentGrams !== undefined && { standardFilamentGrams: parseFloat(body.standardFilamentGrams) }),
          ...(sellingPrice !== undefined && { sellingPrice }),
          ...(productionCost !== undefined && { productionCost }),
          ...(body.isPublished !== undefined && { isPublished: Boolean(body.isPublished) }),
          ...(body.stockQuantity !== undefined && { stockQuantity: parseInt(body.stockQuantity) }),
          ...(body.dimensions !== undefined && { dimensions: body.dimensions }),
          ...(body.imageUrl !== undefined && { imageUrl: body.imageUrl }),
          ...(body.images !== undefined && { images: body.images }),
          ...(derivedColorOptions !== undefined && { colorOptions: derivedColorOptions }),
          ...(mergedSpecs !== undefined && { specifications: mergedSpecs }),
        },
      });

      if (body.stlFileUrl !== undefined) {
        const nextStl = body.stlFileUrl ? String(body.stlFileUrl).trim() : null;
        const activeVersion = current.versions?.find((v) => v.active) || current.versions?.[0];
        if (activeVersion) {
          await tx.productVersion.update({
            where: { id: activeVersion.id },
            data: { stlFileUrl: nextStl },
          });
        } else if (nextStl) {
          await tx.productVersion.create({
            data: {
              productId: params.id,
              version: current.currentVersion || '1.0',
              revision: 1,
              changeLog: 'STL CAD reference added',
              stlFileUrl: nextStl,
              active: true,
            },
          });
        }

        if (nextStl && nextStl !== activeVersion?.stlFileUrl) {
          await tx.designFile.create({
            data: {
              productId: params.id,
              fileName: body.stlFileName || `${prod.sku}_v${prod.currentVersion || '1.0'}.stl`,
              fileType: 'STL',
              fileUrl: nextStl,
              fileSize: body.stlFileSize ? parseInt(body.stlFileSize) : null,
              version: prod.currentVersion || '1.0',
              approval: 'PRODUCTION',
            },
          });
        }
      }

      return tx.product.findUnique({
        where: { id: params.id },
        include: {
          versions: { orderBy: { createdAt: 'desc' } },
          designFiles: { orderBy: { createdAt: 'desc' } },
        },
      });
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Product update error:', error);
    return NextResponse.json({ error: 'Failed to update product' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await db.product.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete product' }, { status: 500 });
  }
}
