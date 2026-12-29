import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { safeInt, safeFloat, handlePrismaError } from '@/lib/api-helpers';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const profile = await db.printProfile.findUnique({
      where: { id: params.id },
      include: {
        calibration: { include: { printer: true } },
        printJobs: { take: 5, orderBy: { createdAt: 'desc' }, include: { printer: true, product: true } },
      },
    });
    if (!profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    return NextResponse.json(profile);
  } catch (error) {
    return handlePrismaError(error, 'Failed to fetch profile');
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const existing = await db.printProfile.findUnique({ where: { id: params.id } });
    if (!existing) return NextResponse.json({ error: 'Profile not found' }, { status: 404 });

    const wallLoopsRaw = body.wallLoops !== undefined ? body.wallLoops : body.wallCount;

    const updated = await db.printProfile.update({
      where: { id: params.id },
      data: {
        ...(body.name && { name: body.name }),
        ...(body.material && { material: body.material }),
        ...(body.printerModel !== undefined && { printerModel: body.printerModel }),
        ...(body.slicerName && { slicerName: body.slicerName }),
        ...(body.slicerVersion !== undefined && { slicerVersion: body.slicerVersion }),
        ...(body.status && { status: body.status }),
        ...(body.version && { version: body.version }),
        ...(body.approvedBy !== undefined && { approvedBy: body.approvedBy }),
        ...(body.nozzleSize !== undefined && { nozzleSize: safeFloat(body.nozzleSize, existing.nozzleSize) }),
        ...(body.printSpeed !== undefined && { printSpeed: safeInt(body.printSpeed, existing.printSpeed) }),
        ...(body.nozzleTemp !== undefined && { nozzleTemp: safeInt(body.nozzleTemp, existing.nozzleTemp) }),
        ...(body.bedTemp !== undefined && { bedTemp: safeInt(body.bedTemp, existing.bedTemp) }),
        ...(body.layerHeight !== undefined && { layerHeight: safeFloat(body.layerHeight, existing.layerHeight) }),
        ...(body.infillPercent !== undefined && { infillPercent: safeInt(body.infillPercent, existing.infillPercent) }),
        ...(body.infillPattern && { infillPattern: body.infillPattern }),
        ...(wallLoopsRaw !== undefined && { wallLoops: safeInt(wallLoopsRaw, existing.wallLoops) }),
        ...(body.coolingFanSpeed !== undefined && { coolingFanSpeed: safeInt(body.coolingFanSpeed, existing.coolingFanSpeed) }),
        ...(body.retractionDistance !== undefined && { retractionDistance: safeFloat(body.retractionDistance, existing.retractionDistance) }),
        ...(body.notes !== undefined && { notes: body.notes }),
      },
      include: { calibration: true },
    });

    return NextResponse.json(updated);
  } catch (error) {
    return handlePrismaError(error, 'Failed to update profile');
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await db.printProfile.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handlePrismaError(error, 'Failed to delete profile');
  }
}
