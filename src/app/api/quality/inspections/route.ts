import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { safeFloat, nextSequentialCode, handlePrismaError } from '@/lib/api-helpers';
import { createNotificationSafe, invalidateNotificationSyncCache } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const stage = searchParams.get('stage');
    const result = searchParams.get('result');

    const where: any = {};
    if (stage && stage !== 'ALL') where.inspectionStage = stage;
    if (result && result !== 'ALL') where.result = result;

    const inspections = await db.qualityInspection.findMany({
      where,
      orderBy: { inspectionDate: 'desc' },
      include: {
        order: { include: { customer: true } },
        product: true,
        printJob: { include: { printer: true } },
        capas: true,
      },
    });

    return NextResponse.json(inspections);
  } catch (error) {
    return handlePrismaError(error, 'Failed to fetch inspections');
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const qcCode =
      body.qcCode ||
      (await nextSequentialCode({
        findExisting: () => db.qualityInspection.findMany({ select: { qcCode: true } }),
        field: 'qcCode',
        prefix: 'QC',
        pad: 4,
        includeYear: true,
      }));

    const result = body.result || 'PASSED';
    const defectType = result === 'FAILED' ? body.defectType || 'DIMENSIONAL' : null;
    const severity = body.severity || (result === 'PASSED' ? 'MINOR' : 'MAJOR');

    const newInspection = await db.$transaction(async (tx) => {
      const created = await tx.qualityInspection.create({
        data: {
          qcCode,
          orderId: body.orderId || null,
          productId: body.productId || null,
          printJobId: body.printJobId || null,
          inspector: body.inspector || 'LAYERS 3D Quality Inspector',
          inspectionStage: body.inspectionStage || 'FINAL',
          specification: body.specification || 'Dimensional Accuracy & Interlayer Bonding',
          requiredValue: body.requiredValue || null,
          actualValue: body.actualValue || null,
          tolerance: body.tolerance || '±0.1mm',
          result,
          severity,
          defectType,
          rootCause: body.rootCause || null,
          correctiveAction: body.correctiveAction || null,
          preventiveAction: body.preventiveAction || null,
          reworkRequired: Boolean(body.reworkRequired),
          reprintRequired: Boolean(body.reprintRequired),
          notes: body.notes || null,
        },
        include: {
          order: true,
          product: true,
          printJob: true,
        },
      });

      if (body.printJobId) {
        await tx.printJob.update({
          where: { id: body.printJobId },
          data: { qcStatus: result },
        });
      }

      if (body.orderId) {
        await tx.order.update({
          where: { id: body.orderId },
          data: { qcStatus: result },
        });
      }

      if (result === 'FAILED' && defectType) {
        await tx.defect.create({
          data: {
            inspectionId: created.id,
            defectType,
            description: body.rootCause || `Failed QC inspection: ${created.specification}`,
            severity,
            costImpact: Math.max(0, safeFloat(body.costImpact, 450)),
          },
        });
      }

      return created;
    });

    if (result === 'FAILED' || result === 'REWORK_REQUIRED') {
      await createNotificationSafe({
        type: 'QC_FAILURE',
        entityType: 'QualityInspection',
        entityId: newInspection.id,
        title: `QC ${result.replace(/_/g, ' ')}: ${newInspection.qcCode}`,
        message: `${(defectType || 'Quality variance').replace(/_/g, ' ')} — ${newInspection.specification}.`,
        deduplicateUnread: true,
      });
    }
    invalidateNotificationSyncCache();

    return NextResponse.json(newInspection, { status: 201 });
  } catch (error) {
    return handlePrismaError(error, 'Failed to create quality inspection');
  }
}
