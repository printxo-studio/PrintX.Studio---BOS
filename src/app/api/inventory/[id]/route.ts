import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { safeFloat, handlePrismaError } from '@/lib/api-helpers';
import { createNotificationSafe, invalidateNotificationSyncCache } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const item = await db.inventoryItem.findUnique({
      where: { id: params.id },
      include: { supplier: true },
    });
    if (!item) return NextResponse.json({ error: 'Item not found' }, { status: 404 });
    return NextResponse.json(item);
  } catch (error) {
    return handlePrismaError(error, 'Failed to fetch inventory item');
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const current = await db.inventoryItem.findUnique({ where: { id: params.id } });
    if (!current) return NextResponse.json({ error: 'Item not found' }, { status: 404 });

    let newQuantity = current.quantity;

    if (body.action === 'ADJUST') {
      const delta = safeFloat(body.delta, 0);
      newQuantity = Math.max(0, current.quantity + delta);
    } else if (body.quantity !== undefined) {
      newQuantity = Math.max(0, safeFloat(body.quantity, current.quantity));
    }

    const reorderLevel =
      body.reorderLevel !== undefined
        ? Math.max(0, safeFloat(body.reorderLevel, current.reorderLevel))
        : current.reorderLevel;
    const unitCost =
      body.unitCost !== undefined
        ? Math.max(0, safeFloat(body.unitCost, current.unitCost))
        : current.unitCost;

    let computedStatus = 'IN_STOCK';
    if (newQuantity <= 0) computedStatus = 'OUT_OF_STOCK';
    else if (newQuantity <= reorderLevel * 0.5) computedStatus = 'CRITICAL';
    else if (newQuantity <= reorderLevel) computedStatus = 'LOW_STOCK';

    const updated = await db.inventoryItem.update({
      where: { id: params.id },
      data: {
        quantity: newQuantity,
        totalValue: Math.round(newQuantity * unitCost * 100) / 100,
        status: computedStatus,
        ...(body.itemName && { itemName: body.itemName }),
        ...(body.category && { category: body.category }),
        ...(body.unit && { unit: body.unit }),
        ...(body.unitCost !== undefined && { unitCost }),
        ...(body.reorderLevel !== undefined && { reorderLevel }),
        ...(body.storageLocation !== undefined && { storageLocation: body.storageLocation }),
        ...(body.supplierId !== undefined && { supplierId: body.supplierId || null }),
        ...(body.notes !== undefined && { notes: body.notes }),
      },
      include: { supplier: true },
    });

    if (
      (computedStatus === 'LOW_STOCK' || computedStatus === 'CRITICAL' || computedStatus === 'OUT_OF_STOCK') &&
      computedStatus !== current.status
    ) {
      await createNotificationSafe({
        type: 'LOW_STOCK',
        entityType: 'InventoryItem',
        entityId: updated.id,
        title: computedStatus === 'OUT_OF_STOCK' ? `Out of Stock: ${updated.itemName}` : `Low Stock: ${updated.itemName}`,
        message: `${updated.itemName} reached ${updated.quantity} ${updated.unit}. Reorder threshold is ${updated.reorderLevel}.`,
        deduplicateUnread: true,
      });
    }
    invalidateNotificationSyncCache();

    return NextResponse.json(updated);
  } catch (error) {
    return handlePrismaError(error, 'Failed to update inventory item');
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await db.inventoryItem.delete({ where: { id: params.id } });
    invalidateNotificationSyncCache();
    return NextResponse.json({ success: true });
  } catch (error) {
    return handlePrismaError(error, 'Failed to delete inventory item');
  }
}
