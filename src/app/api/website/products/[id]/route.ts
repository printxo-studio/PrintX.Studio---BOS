import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const current = await db.product.findUnique({ where: { id: params.id } });
    if (!current) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const updateData: any = {};
    if (body.name !== undefined) updateData.name = String(body.name).trim();
    if (body.slug !== undefined) {
      updateData.slug = String(body.slug)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    }
    if (body.categoryId !== undefined) {
      updateData.categoryId = body.categoryId || null;
      if (body.categoryId) {
        const cat = await db.category.findUnique({ where: { id: body.categoryId } });
        if (cat) updateData.category = cat.name;
      }
    } else if (body.category !== undefined) {
      updateData.category = body.category;
    }

    if (body.shortDescription !== undefined) updateData.shortDescription = body.shortDescription;
    if (body.description !== undefined) updateData.description = body.description;
    if (body.sellingPrice !== undefined) updateData.sellingPrice = Number(body.sellingPrice) || 0;
    if (body.salePrice !== undefined) {
      updateData.salePrice =
        body.salePrice === '' || body.salePrice === null ? null : Number(body.salePrice);
    }
    if (body.productionCost !== undefined) updateData.productionCost = Number(body.productionCost) || 0;
    if (body.stockQuantity !== undefined) updateData.stockQuantity = Math.max(0, Number(body.stockQuantity) || 0);
    if (body.stockVisibility !== undefined) updateData.stockVisibility = Boolean(body.stockVisibility);
    if (body.isPublished !== undefined) updateData.isPublished = Boolean(body.isPublished);
    if (body.isFeatured !== undefined) updateData.isFeatured = Boolean(body.isFeatured);
    if (body.status !== undefined) updateData.status = body.status;
    if (body.dimensions !== undefined) updateData.dimensions = body.dimensions;
    if (body.materialName !== undefined) updateData.materialName = body.materialName;
    if (body.allowedMaterials !== undefined) updateData.allowedMaterials = body.allowedMaterials;
    if (body.colorOptions !== undefined) updateData.colorOptions = body.colorOptions;
    if (body.specifications !== undefined) updateData.specifications = body.specifications;
    if (body.relatedProductIds !== undefined) updateData.relatedProductIds = body.relatedProductIds;
    if (body.imageUrl !== undefined) updateData.imageUrl = body.imageUrl;
    if (body.images !== undefined) updateData.images = body.images;

    const sp = updateData.salePrice !== undefined ? (updateData.salePrice ?? updateData.sellingPrice ?? current.sellingPrice) : (current.salePrice ?? current.sellingPrice);
    const pc = updateData.productionCost ?? current.productionCost ?? 0;
    updateData.estimatedMargin = sp > 0 ? Math.round((((sp - pc) / sp) * 100) * 10) / 10 : 0;

    const updated = await db.$transaction(async (tx) => {
      const prod = await tx.product.update({
        where: { id: params.id },
        data: updateData,
      });

      if (Array.isArray(body.variants)) {
        await tx.productVariant.deleteMany({ where: { productId: params.id } });
        if (body.variants.length > 0) {
          await tx.productVariant.createMany({
            data: body.variants.map((v: any) => ({
              productId: params.id,
              materialCode: v.materialCode || prod.materialName || 'PLA',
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
      }

      return tx.product.findUnique({
        where: { id: params.id },
        include: { categoryRef: true, variants: { include: { color: true } } },
      });
    });

    return NextResponse.json({ success: true, product: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update product' }, { status: 500 });
  }
}
