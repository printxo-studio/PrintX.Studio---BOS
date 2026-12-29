import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { DEFECT_CATALOG } from '@/lib/constants';
import { handlePrismaError } from '@/lib/api-helpers';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const defects = await db.defect.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        inspection: {
          include: {
            printJob: { include: { printer: true, product: true } },
            product: true,
          },
        },
      },
    });

    const failedInspections = await db.qualityInspection.findMany({
      where: { result: 'FAILED', defectType: { not: null } },
      include: { product: true, printJob: { include: { printer: true } }, defects: true },
    });

    const typeMap: Record<string, { count: number; totalCost: number; severity: Record<string, number> }> = {};
    DEFECT_CATALOG.forEach((d) => {
      typeMap[d.id] = { count: 0, totalCost: 0, severity: { MINOR: 0, MAJOR: 0, CRITICAL: 0 } };
    });

    // Track inspections that already have explicit Defect rows so we NEVER double-count cost!
    const inspectionsWithDefectRows = new Set<string>();
    defects.forEach((d) => {
      if (d.inspectionId) inspectionsWithDefectRows.add(d.inspectionId);
      const type = d.defectType || 'OTHER';
      if (!typeMap[type]) {
        typeMap[type] = { count: 0, totalCost: 0, severity: { MINOR: 0, MAJOR: 0, CRITICAL: 0 } };
      }
      typeMap[type].count += 1;
      typeMap[type].totalCost += d.costImpact || 0;
      const sev = d.severity || 'MAJOR';
      typeMap[type].severity[sev] = (typeMap[type].severity[sev] || 0) + 1;
    });

    // Add failed inspections that have no child Defect rows
    failedInspections.forEach((fi) => {
      if (inspectionsWithDefectRows.has(fi.id)) return;
      const type = fi.defectType || 'OTHER';
      if (!typeMap[type]) {
        typeMap[type] = { count: 0, totalCost: 0, severity: { MINOR: 0, MAJOR: 0, CRITICAL: 0 } };
      }
      typeMap[type].count += 1;
      typeMap[type].totalCost += 450; // estimated rework cost when no Defect cost recorded
      const sev = fi.severity || 'MAJOR';
      typeMap[type].severity[sev] = (typeMap[type].severity[sev] || 0) + 1;
    });

    const totalDefects = Object.values(typeMap).reduce((acc, curr) => acc + curr.count, 0);

    const paretoData = Object.entries(typeMap)
      .filter(([_, data]) => data.count > 0)
      .map(([type, data]) => {
        const catalogEntry = DEFECT_CATALOG.find((c) => c.id === type);
        const name = catalogEntry ? catalogEntry.name : type;
        return {
          type,
          name,
          count: data.count,
          totalCost: data.totalCost,
          percentage: totalDefects > 0 ? Math.round((data.count / totalDefects) * 100) : 0,
        };
      })
      .sort((a, b) => b.count - a.count);

    return NextResponse.json({
      defects,
      paretoData,
      totalDefects,
      totalScrapCost: paretoData.reduce((sum, p) => sum + p.totalCost, 0),
    });
  } catch (error) {
    return handlePrismaError(error, 'Failed to fetch defect analytics');
  }
}
