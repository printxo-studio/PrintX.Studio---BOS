import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { safeFloat, safeInt, nextSequentialCode, handlePrismaError } from '@/lib/api-helpers';
import { createNotificationSafe, invalidateNotificationSyncCache } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const job = await db.printJob.findUnique({
      where: { id: params.id },
      include: {
        order: { include: { customer: true } },
        product: true,
        printer: true,
        filamentSpool: true,
        printProfile: true,
        calibration: true,
        inspections: true,
      },
    });
    if (!job) return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    return NextResponse.json(job);
  } catch (error) {
    return handlePrismaError(error, 'Failed to fetch job');
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const currentJob = await db.printJob.findUnique({
      where: { id: params.id },
      include: { printer: true, filamentSpool: true, order: true },
    });

    if (!currentJob) return NextResponse.json({ error: 'Job not found' }, { status: 404 });

    // 1. ACTION: START PRINTING
    if (body.action === 'START') {
      if (currentJob.status === 'COMPLETED') {
        return NextResponse.json({ error: 'Completed jobs cannot be restarted.' }, { status: 409 });
      }
      const updated = await db.$transaction(async (tx) => {
        const job = await tx.printJob.update({
          where: { id: params.id },
          data: {
            status: 'PRINTING',
            startedAt: currentJob.startedAt || new Date(),
          },
        });

        await tx.printer.update({
          where: { id: currentJob.printerId },
          data: { status: 'PRINTING' },
        });

        if (currentJob.orderId) {
          await tx.order.update({
            where: { id: currentJob.orderId },
            data: {
              productionStatus: 'IN_PROGRESS',
              overallStatus:
                currentJob.order?.overallStatus === 'CONFIRMED' || currentJob.order?.overallStatus === 'DRAFT'
                  ? 'IN_PRODUCTION'
                  : currentJob.order?.overallStatus,
            },
          });
        }
        return job;
      });
      invalidateNotificationSyncCache();
      return NextResponse.json(updated);
    }

    // 2. ACTION: COMPLETE PRINT (guarded against double execution!)
    if (body.action === 'COMPLETE') {
      if (currentJob.status === 'COMPLETED') {
        return NextResponse.json({ error: 'This print job is already completed.' }, { status: 409 });
      }
      const actualTime = Math.max(0, safeFloat(body.actualTimeHours, currentJob.estimatedTimeHours || 0));
      const actualFilament = Math.max(0, safeFloat(body.actualFilamentG, currentJob.estimatedFilamentG || 0));
      const wasteFilament = Math.max(0, safeFloat(body.wasteFilamentG, 0));
      const totalFilamentUsed = actualFilament + wasteFilament;

      let lowSpoolAlert: { id: string; spoolCode: string; brand: string; material: string; newWeight: number } | null = null;

      const updatedJob = await db.$transaction(async (tx) => {
        const job = await tx.printJob.update({
          where: { id: params.id },
          data: {
            status: 'COMPLETED',
            result: 'SUCCESS',
            completedAt: new Date(),
            actualTimeHours: actualTime,
            actualFilamentG: actualFilament,
            wasteFilamentG: wasteFilament,
          },
        });

        await tx.printer.update({
          where: { id: currentJob.printerId },
          data: {
            status: 'AVAILABLE',
            totalPrintHours: { increment: actualTime },
            totalJobs: { increment: 1 },
            successfulJobs: { increment: 1 },
          },
        });

        if (currentJob.printProfileId) {
          await tx.printProfile.update({
            where: { id: currentJob.printProfileId },
            data: {
              totalPrints: { increment: 1 },
              successfulPrints: { increment: 1 },
            },
          });
        }

        if (currentJob.filamentSpoolId && currentJob.filamentSpool) {
          const spool = currentJob.filamentSpool;
          const newWeight = Math.max(0, Math.round((spool.currentWeightG - totalFilamentUsed) * 10) / 10);
          const newUsed = spool.usedWeightG + actualFilament;
          const newWaste = spool.wasteWeightG + wasteFilament;
          const newStatus =
            newWeight <= 0 ? 'EMPTY' : newWeight <= spool.reorderLevelG ? 'LOW' : 'IN_USE';

          await tx.filamentSpool.update({
            where: { id: spool.id },
            data: {
              currentWeightG: newWeight,
              usedWeightG: newUsed,
              wasteWeightG: newWaste,
              status: newStatus,
            },
          });

          if ((newStatus === 'LOW' || newStatus === 'EMPTY') && spool.status !== 'LOW' && spool.status !== 'EMPTY') {
            lowSpoolAlert = {
              id: spool.id,
              spoolCode: spool.spoolCode,
              brand: spool.brand,
              material: spool.material,
              newWeight,
            };
          }
        }

        if (currentJob.orderId && currentJob.productId) {
          const item = await tx.orderItem.findFirst({
            where: { orderId: currentJob.orderId, productId: currentJob.productId },
          });
          if (item) {
            await tx.orderItem.update({
              where: { id: item.id },
              data: { producedQty: { increment: currentJob.quantity } },
            });
          }
        }

        // Sync order productionStatus when all jobs for the order complete
        if (currentJob.orderId) {
          const remaining = await tx.printJob.count({
            where: {
              orderId: currentJob.orderId,
              status: { in: ['QUEUED', 'SCHEDULED', 'PRINTING', 'PAUSED'] },
            },
          });
          if (remaining === 0) {
            await tx.order.update({
              where: { id: currentJob.orderId },
              data: { productionStatus: 'COMPLETED' },
            });
          }
        }

        return job;
      });

      if (lowSpoolAlert) {
        const alert = lowSpoolAlert as { id: string; spoolCode: string; brand: string; material: string; newWeight: number };
        await createNotificationSafe({
          type: 'LOW_STOCK',
          entityType: 'FilamentSpool',
          entityId: alert.id,
          title: `Spool Low: ${alert.brand} ${alert.material} (${alert.spoolCode})`,
          message: `Only ${alert.newWeight}g remaining on spool ${alert.spoolCode}. Reorder recommended.`,
          deduplicateUnread: true,
        });
      }
      invalidateNotificationSyncCache();
      return NextResponse.json(updatedJob);
    }

    // 3. ACTION: FAIL PRINT (guarded against double execution!)
    if (body.action === 'FAIL') {
      if (currentJob.status === 'FAILED') {
        return NextResponse.json({ error: 'This print job is already marked failed.' }, { status: 409 });
      }
      const reason = body.failureReason || 'Bed adhesion / warping issue';
      const actualTime = Math.max(0, safeFloat(body.actualTimeHours, currentJob.estimatedTimeHours || 0));
      const wasteFilament = Math.max(0, safeFloat(body.wasteFilamentG, 0));

      const qcCode = await nextSequentialCode({
        findExisting: () => db.qualityInspection.findMany({ select: { qcCode: true } }),
        field: 'qcCode',
        prefix: 'QC',
        pad: 4,
        includeYear: true,
      });

      const updatedJob = await db.$transaction(async (tx) => {
        const job = await tx.printJob.update({
          where: { id: params.id },
          data: {
            status: 'FAILED',
            result: body.result || 'FAILED',
            failureReason: reason,
            completedAt: new Date(),
            actualTimeHours: actualTime,
            wasteFilamentG: { increment: wasteFilament },
            qcStatus: 'FAILED',
          },
        });

        await tx.printer.update({
          where: { id: currentJob.printerId },
          data: {
            status: 'AVAILABLE',
            totalPrintHours: { increment: actualTime },
            totalJobs: { increment: 1 },
            failedJobs: { increment: 1 },
          },
        });

        if (currentJob.printProfileId) {
          await tx.printProfile.update({
            where: { id: currentJob.printProfileId },
            data: {
              totalPrints: { increment: 1 },
              failedPrints: { increment: 1 },
            },
          });
        }

        if (wasteFilament > 0 && currentJob.filamentSpoolId && currentJob.filamentSpool) {
          const newWeight = Math.max(0, currentJob.filamentSpool.currentWeightG - wasteFilament);
          await tx.filamentSpool.update({
            where: { id: currentJob.filamentSpoolId },
            data: {
              currentWeightG: newWeight,
              wasteWeightG: { increment: wasteFilament },
              status: newWeight <= 0 ? 'EMPTY' : newWeight <= currentJob.filamentSpool.reorderLevelG ? 'LOW' : currentJob.filamentSpool.status,
            },
          });
        }

        const defectType = body.defectType || 'WARPING';
        const qc = await tx.qualityInspection.create({
          data: {
            qcCode,
            orderId: currentJob.orderId,
            productId: currentJob.productId,
            printJobId: currentJob.id,
            inspector: body.inspector || 'LAYERS 3D Operator',
            inspectionStage: 'IN_PROCESS',
            specification: 'In-process print execution',
            result: 'FAILED',
            severity: 'MAJOR',
            defectType,
            rootCause: reason,
            reprintRequired: true,
            notes: `Print failure on machine ${currentJob.printer?.name || 'Printer'}. Reason: ${reason}`,
          },
        });

        await tx.defect.create({
          data: {
            inspectionId: qc.id,
            defectType,
            severity: 'MAJOR',
            costImpact: Math.round(wasteFilament * (currentJob.filamentSpool?.costPerGram || 1.8)) || 250,
            description: reason,
          },
        });

        return job;
      });

      await createNotificationSafe({
        type: 'QC_FAILURE',
        entityType: 'PrintJob',
        entityId: currentJob.id,
        title: `Print Failed: ${currentJob.jobCode}`,
        message: `${currentJob.printer?.name || 'Printer'} — ${reason}. QC log ${qcCode} created.`,
        deduplicateUnread: true,
      });
      invalidateNotificationSyncCache();
      return NextResponse.json(updatedJob);
    }

    // General field update — release old printer if reassigned or cancelled while printing
    const updated = await db.$transaction(async (tx) => {
      const nextStatus = body.status || currentJob.status;
      const nextPrinterId = body.printerId || currentJob.printerId;

      if (
        currentJob.status === 'PRINTING' &&
        (nextPrinterId !== currentJob.printerId || ['CANCELLED', 'PAUSED', 'QUEUED', 'SCHEDULED', 'COMPLETED', 'FAILED'].includes(nextStatus))
      ) {
        await tx.printer.update({
          where: { id: currentJob.printerId },
          data: { status: 'AVAILABLE' },
        });
      }

      return tx.printJob.update({
        where: { id: params.id },
        data: {
          ...(body.status && { status: body.status }),
          ...(body.qcStatus && { qcStatus: body.qcStatus }),
          ...(body.operator !== undefined && { operator: body.operator }),
          ...(body.quantity !== undefined && { quantity: Math.max(1, safeInt(body.quantity, currentJob.quantity)) }),
          ...(body.estimatedTimeHours !== undefined && { estimatedTimeHours: Math.max(0, safeFloat(body.estimatedTimeHours, currentJob.estimatedTimeHours)) }),
          ...(body.estimatedFilamentG !== undefined && { estimatedFilamentG: Math.max(0, safeFloat(body.estimatedFilamentG, currentJob.estimatedFilamentG)) }),
          ...(body.printerId && { printerId: body.printerId }),
          ...(body.filamentSpoolId !== undefined && { filamentSpoolId: body.filamentSpoolId || null }),
          ...(body.notes !== undefined && { notes: body.notes }),
        },
      });
    });

    invalidateNotificationSyncCache();
    return NextResponse.json(updated);
  } catch (error) {
    return handlePrismaError(error, 'Failed to update print job');
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await db.$transaction(async (tx) => {
      const existing = await tx.printJob.findUnique({ where: { id: params.id } });
      if (!existing) throw Object.assign(new Error('Not found'), { code: 'P2025' });
      await tx.printJob.delete({ where: { id: params.id } });
      if (existing.status === 'PRINTING') {
        await tx.printer.update({
          where: { id: existing.printerId },
          data: { status: 'AVAILABLE' },
        });
      }
    });
    invalidateNotificationSyncCache();
    return NextResponse.json({ success: true });
  } catch (error) {
    return handlePrismaError(error, 'Failed to delete print job');
  }
}
