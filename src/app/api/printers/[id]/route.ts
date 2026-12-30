import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { safeFloat, safeDate, handlePrismaError } from '@/lib/api-helpers';
import { createNotificationSafe, invalidateNotificationSyncCache } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const printer = await db.printer.findUnique({
      where: { id: params.id },
      include: {
        printJobs: {
          orderBy: { createdAt: 'desc' },
          include: { product: true, filamentSpool: true, order: true },
        },
        maintenances: {
          orderBy: { performedAt: 'desc' },
        },
        calibrations: {
          orderBy: { date: 'desc' },
        },
        _count: {
          select: { printJobs: true, calibrations: true, maintenances: true, tasks: true },
        },
      },
    });

    if (!printer) return NextResponse.json({ error: 'Printer not found' }, { status: 404 });
    return NextResponse.json(printer);
  } catch (error) {
    return handlePrismaError(error, 'Failed to fetch printer');
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();

    // Add Maintenance Log in a transaction
    if (body.action === 'ADD_MAINTENANCE') {
      const maintCost = Math.max(0, safeFloat(body.cost, 0));
      const maintenance = await db.$transaction(async (tx) => {
        const log = await tx.printerMaintenance.create({
          data: {
            printerId: params.id,
            maintenanceType: body.maintenanceType || 'ROUTINE',
            description: body.description || 'Routine maintenance',
            cost: maintCost,
            performedBy: body.performedBy || 'Operator',
            performedAt: safeDate(body.performedAt) || new Date(),
            nextDueAt: safeDate(body.nextDueAt),
            notes: body.notes || null,
          },
        });

        await tx.printer.update({
          where: { id: params.id },
          data: {
            maintenanceCost: { increment: maintCost },
          },
        });

        return log;
      });

      invalidateNotificationSyncCache();
      return NextResponse.json(maintenance);
    }

    const existing = await db.printer.findUnique({ where: { id: params.id } });
    if (!existing) return NextResponse.json({ error: 'Printer not found' }, { status: 404 });

    const updated = await db.printer.update({
      where: { id: params.id },
      data: {
        ...(body.name && { name: body.name }),
        ...(body.manufacturer !== undefined && { manufacturer: body.manufacturer }),
        ...(body.model !== undefined && { model: body.model }),
        ...(body.serialNumber !== undefined && { serialNumber: body.serialNumber }),
        ...(body.status && { status: body.status }),
        ...(body.location !== undefined && { location: body.location }),
        ...(body.nozzleSize !== undefined && { nozzleSize: safeFloat(body.nozzleSize, existing.nozzleSize) }),
        ...(body.nozzleType !== undefined && { nozzleType: body.nozzleType }),
        ...(body.purchaseCost !== undefined && { purchaseCost: safeFloat(body.purchaseCost, existing.purchaseCost) }),
        ...(body.notes !== undefined && { notes: body.notes }),
      },
    });

    if (
      body.status &&
      ['ERROR', 'MAINTENANCE', 'OFFLINE'].includes(body.status) &&
      body.status !== existing.status
    ) {
      await createNotificationSafe({
        type: 'MACHINE_ALERT',
        entityType: 'Printer',
        entityId: updated.id,
        title: `Printer ${updated.status}: ${updated.name}`,
        message: `${updated.printerCode} changed from ${existing.status} to ${updated.status}.`,
        deduplicateUnread: true,
      });
    }
    invalidateNotificationSyncCache();

    return NextResponse.json(updated);
  } catch (error) {
    return handlePrismaError(error, 'Failed to update printer');
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { searchParams } = new URL(request.url);
    const force = searchParams.get('force') === 'true';

    const existing = await db.printer.findUnique({
      where: { id: params.id },
      include: {
        printJobs: { select: { id: true, jobCode: true } },
        calibrations: { select: { id: true, calibrationCode: true } },
        maintenances: { select: { id: true } },
        tasks: { select: { id: true, title: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Printer not found.' }, { status: 404 });
    }

    const hasJobs = existing.printJobs.length > 0;
    const hasCalibrations = existing.calibrations.length > 0;

    if (!force && (hasJobs || hasCalibrations)) {
      const reasons: string[] = [];
      if (hasJobs) {
        reasons.push(
          `${existing.printJobs.length} print job(s): ${existing.printJobs.map((j) => j.jobCode).join(', ')}`
        );
      }
      if (hasCalibrations) {
        reasons.push(
          `${existing.calibrations.length} calibration(s): ${existing.calibrations.map((c) => c.calibrationCode).join(', ')}`
        );
      }
      return NextResponse.json(
        {
          error: `Printer "${existing.name}" is still linked to ${reasons.join(' and ')}.`,
          canForceDelete: true,
          linked: {
            printJobs: existing.printJobs.length,
            calibrations: existing.calibrations.length,
            maintenances: existing.maintenances.length,
            tasks: existing.tasks.length,
          },
        },
        { status: 409 }
      );
    }

    await db.$transaction(async (tx) => {
      // Unlink tasks referencing this printer (keeps tasks intact)
      if (existing.tasks.length > 0) {
        await tx.task.updateMany({
          where: { printerId: params.id },
          data: { printerId: null },
        });
      }

      // Always clean up printer-owned maintenance logs (no standalone view)
      if (existing.maintenances.length > 0) {
        await tx.printerMaintenance.deleteMany({
          where: { printerId: params.id },
        });
      }

      if (force) {
        const jobIds = existing.printJobs.map((j) => j.id);
        const calIds = existing.calibrations.map((c) => c.id);

        if (jobIds.length > 0) {
          await tx.qualityInspection.updateMany({
            where: { printJobId: { in: jobIds } },
            data: { printJobId: null },
          });
          await tx.printJob.deleteMany({
            where: { id: { in: jobIds } },
          });
        }

        if (calIds.length > 0) {
          await tx.printProfile.updateMany({
            where: { calibrationId: { in: calIds } },
            data: { calibrationId: null },
          });
          await tx.printJob.updateMany({
            where: { calibrationId: { in: calIds } },
            data: { calibrationId: null },
          });
          await tx.rndExperiment.updateMany({
            where: { calibrationId: { in: calIds } },
            data: { calibrationId: null },
          });
          await tx.calibration.deleteMany({
            where: { id: { in: calIds } },
          });
        }
      }

      // Remove stale printer notifications
      await tx.notification.deleteMany({
        where: { entityType: 'Printer', entityId: params.id },
      });

      await tx.printer.delete({ where: { id: params.id } });
    });

    invalidateNotificationSyncCache();
    return NextResponse.json({ success: true });
  } catch (error) {
    return handlePrismaError(error, 'Failed to delete printer');
  }
}
