import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const existing = await db.category.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }

    const updateData: any = {};
    if (body.name !== undefined) updateData.name = String(body.name).trim();
    if (body.slug !== undefined) {
      updateData.slug = String(body.slug)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    }
    if (body.description !== undefined) updateData.description = body.description;
    if (body.imageUrl !== undefined) updateData.imageUrl = body.imageUrl;
    if (body.displayOrder !== undefined) updateData.displayOrder = Number(body.displayOrder) || 0;
    if (body.parentId !== undefined) {
      updateData.parentId = body.parentId && body.parentId !== params.id ? body.parentId : null;
    }
    if (body.isActive !== undefined) updateData.isActive = Boolean(body.isActive);
    if (body.seoTitle !== undefined) updateData.seoTitle = body.seoTitle;
    if (body.seoDescription !== undefined) updateData.seoDescription = body.seoDescription;

    const updated = await db.category.update({
      where: { id: params.id },
      data: updateData,
    });

    // Keep legacy Product.category string synced if category name changed
    if (updateData.name && updateData.name !== existing.name) {
      await db.product.updateMany({
        where: { categoryId: params.id },
        data: { category: updateData.name },
      });
    }

    return NextResponse.json({ success: true, category: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update category' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { searchParams } = new URL(request.url);
    const reassignToId = searchParams.get('reassignToId');
    const archiveOnly = searchParams.get('archive') === 'true';

    const productCount = await db.product.count({ where: { categoryId: params.id } });
    const childCount = await db.category.count({ where: { parentId: params.id } });

    if (archiveOnly) {
      await db.category.update({
        where: { id: params.id },
        data: { isActive: false },
      });
      return NextResponse.json({ success: true, archived: true, message: 'Category archived.' });
    }

    if (productCount > 0 || childCount > 0) {
      if (!reassignToId) {
        return NextResponse.json(
          {
            error: `Category has ${productCount} product(s) and ${childCount} sub-category(ies). Reassign products or archive instead.`,
            requiresReassignment: true,
            productCount,
            childCount,
          },
          { status: 409 }
        );
      }

      const targetCat = await db.category.findUnique({ where: { id: reassignToId } });
      if (!targetCat || targetCat.id === params.id) {
        return NextResponse.json({ error: 'Valid reassignment category is required.' }, { status: 400 });
      }

      await db.$transaction([
        db.product.updateMany({
          where: { categoryId: params.id },
          data: { categoryId: targetCat.id, category: targetCat.name },
        }),
        db.category.updateMany({
          where: { parentId: params.id },
          data: { parentId: targetCat.id },
        }),
        db.category.delete({ where: { id: params.id } }),
      ]);

      return NextResponse.json({
        success: true,
        reassigned: true,
        message: `Products reassigned to "${targetCat.name}" and category deleted.`,
      });
    }

    await db.category.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true, message: 'Category deleted.' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to delete category' }, { status: 500 });
  }
}
