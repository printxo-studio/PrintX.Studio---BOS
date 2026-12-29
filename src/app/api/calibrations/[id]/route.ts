import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { safeDate, safeFloat, handlePrismaError } from '@/lib/api-helpers';
import { createNotificationSafe, invalidateNotificationSyncCache } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const cal = await db.calibration.findUnique({
      where: { id: params.id },
      include: {
        printer: true,
        printProfiles: true,
        printJobs: { take: 5, orderBy: { createdAt: 'desc' }, include: { product: true } },
      },
    });
    if (!cal) return NextResponse.json({ error: 'Calibration not found' }, { status: 404 });
    return NextResponse.json(cal);
  } catch (error) {
    return handlePrismaError(error, 'Failed to fetch calibration');
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const materialValue = body.material !== undefined ? body.material : body.filamentMaterial;

    const updated = await db.calibration.update({
      where: { id: params.id },
      data: {
        ...(body.calibrationType && { calibrationType: body.calibrationType }),
        ...(materialValue && { material: materialValue }),
        ...(body.brand !== undefined && { brand: body.brand }),
        ...(body.parameterName && { parameterName: body.parameterName }),
        ...(body.nozzleSize !== undefined && { nozzleSize: safeFloat(body.nozzleSize, 0.4) }),
        ...(body.recommendedValue !== undefined && { recommendedValue: body.recommendedValue }),
        ...(body.measuredValue !== undefined && { measuredValue: body.measuredValue }),
        ...(body.previousValue !== undefined && { previousValue: body.previousValue }),
        ...(body.testValue !== undefined && { testValue: body.testValue }),
        ...(body.tolerance !== undefined && { tolerance: body.tolerance }),
        ...(body.result && { result: body.result }),
        ...(body.approvalStatus && { approvalStatus: body.approvalStatus }),
        ...(body.approvedBy !== undefined && { approvedBy: body.approvedBy }),
        ...(body.notes !== undefined && { notes: body.notes }),
        ...(body.nextCalibrationDue !== undefined && {
          nextCalibrationDue: safeDate(body.nextCalibrationDue),
        }),
      },
      include: { printer: true },
    });

    if (updated.result === 'FAILED') {
      await createNotificationSafe({
        type: 'CALIBRATION_DUE',
        entityType: 'Calibration',
        entityId: updated.id,
        title: `Calibration Failed: ${updated.calibrationCode}`,
        message: `${updated.printer?.name || 'Printer'} — ${updated.parameterName} (${updated.material}) failed validation.`,
        deduplicateUnread: true,
      });
    }
    invalidateNotificationSyncCache();

    return NextResponse.json(updated);
  } catch (error) {
    return handlePrismaError(error, 'Failed to update calibration');
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await db.calibration.delete({ where: { id: params.id } });
    invalidateNotificationSyncCache();
    return NextResponse.json({ success: true });
  } catch (error) {
    return handlePrismaError(error, 'Failed to delete calibration');
  }
}
