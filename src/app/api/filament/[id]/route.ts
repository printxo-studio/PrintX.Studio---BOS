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
    const spool = await db.filamentSpool.findUnique({
      where: { id: params.id },
      include: {
        printJobs: {
          orderBy: { createdAt: 'desc' },
          include: { product: true, printer: true },
        },
      },
    });

    if (!spool) return NextResponse.json({ error: 'Spool not found' }, { status: 404 });
    return NextResponse.json(spool);
  } catch (error) {
    return handlePrismaError(error, 'Failed to fetch spool');
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();

    const current = await db.filamentSpool.findUnique({ where: { id: params.id } });
    if (!current) return NextResponse.json({ error: 'Spool not found' }, { status: 404 });

    const newWeight =
      body.currentWeightG !== undefined
        ? Math.max(0, safeFloat(body.currentWeightG, current.currentWeightG))
        : current.currentWeightG;

    const newReorder =
      body.reorderLevelG !== undefined
        ? Math.max(0, safeFloat(body.reorderLevelG, current.reorderLevelG))
        : current.reorderLevelG;

    let newStatus = body.status || current.status;
    if (newWeight <= 0) {
      newStatus = 'EMPTY';
    } else if (newWeight <= newReorder) {
      newStatus = 'LOW';
    } else if (!body.status && (current.status === 'LOW' || current.status === 'EMPTY')) {
      // Automatically restore status when refilled above reorder level
      newStatus = 'IN_STOCK';
    }

    const spoolCostInput = body.spoolCost !== undefined ? body.spoolCost : body.costPerSpool;
    const spoolCost =
      spoolCostInput !== undefined
        ? Math.max(0, safeFloat(spoolCostInput, current.spoolCost))
        : undefined;
    const initialWeightG =
      body.initialWeightG !== undefined
        ? Math.max(0, safeFloat(body.initialWeightG, current.initialWeightG))
        : undefined;

    const effectiveCost = spoolCost !== undefined ? spoolCost : current.spoolCost;
    const effectiveInit = initialWeightG !== undefined ? initialWeightG : current.initialWeightG;
    const costPerGram =
      body.costPerGram !== undefined
        ? Math.max(0, safeFloat(body.costPerGram, current.costPerGram))
        : (spoolCost !== undefined || initialWeightG !== undefined) && effectiveInit > 0
        ? Math.round((effectiveCost / effectiveInit) * 1000) / 1000
        : undefined;

    const colorValue = body.color !== undefined ? body.color : body.colorName;
    const batchValue = body.batchLotNumber !== undefined ? body.batchLotNumber : body.batchNumber;

    const updated = await db.filamentSpool.update({
      where: { id: params.id },
      data: {
        currentWeightG: newWeight,
        reorderLevelG: newReorder,
        status: newStatus,
        ...(body.spoolCode && { spoolCode: body.spoolCode }),
        ...(body.brand && { brand: body.brand }),
        ...(body.material && { material: body.material }),
        ...(body.series !== undefined && { series: body.series }),
        ...(colorValue && { color: colorValue }),
        ...(body.colorHex && { colorHex: body.colorHex }),
        ...(initialWeightG !== undefined && { initialWeightG }),
        ...(spoolCost !== undefined && { spoolCost }),
        ...(costPerGram !== undefined && { costPerGram }),
        ...(batchValue !== undefined && { batchLotNumber: batchValue }),
        ...(body.dryingStatus && { dryingStatus: body.dryingStatus }),
        ...(body.dryingStatus === 'DRIED' && { lastDriedAt: new Date() }),
        ...(body.storageLocation !== undefined && { storageLocation: body.storageLocation }),
        ...(body.supplier !== undefined && { supplier: body.supplier }),
      },
    });

    if (newStatus === 'LOW' || newStatus === 'EMPTY') {
      await createNotificationSafe({
        type: 'LOW_STOCK',
        entityType: 'FilamentSpool',
        entityId: updated.id,
        title: newStatus === 'EMPTY' ? `Spool Empty: ${updated.spoolCode}` : `Low Filament: ${updated.spoolCode}`,
        message: `${updated.brand} ${updated.material} (${updated.color}) has ${Math.round(updated.currentWeightG)}g left (reorder: ${updated.reorderLevelG}g).`,
        deduplicateUnread: true,
      });
    }
    invalidateNotificationSyncCache();

    return NextResponse.json(updated);
  } catch (error) {
    return handlePrismaError(error, 'Failed to update spool');
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await db.filamentSpool.delete({ where: { id: params.id } });
    invalidateNotificationSyncCache();
    return NextResponse.json({ success: true });
  } catch (error) {
    return handlePrismaError(error, 'Failed to delete spool');
  }
}
