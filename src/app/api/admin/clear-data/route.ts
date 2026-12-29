import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { verifySessionToken, COOKIE_NAME } from '@/lib/session';
import { invalidateNotificationSyncCache } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

/**
 * Owner-only endpoint to wipe all operational & dummy/sample data while
 * preserving User accounts, ColleagueAccess permissions, and Studio Settings.
 */
export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get(COOKIE_NAME)?.value;
    const session = token ? await verifySessionToken(token) : null;

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
    }

    if (session.role !== 'OWNER' && session.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Forbidden: Only Owner or Admin can clear operational data.' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    if (body?.confirm !== 'CLEAR ALL DATA') {
      return NextResponse.json(
        { error: 'Please type "CLEAR ALL DATA" exactly to confirm.' },
        { status: 400 }
      );
    }

    await db.$transaction(async (tx) => {
      // Delete in reverse foreign-key dependency order
      await tx.auditLog.deleteMany();
      await tx.notification.deleteMany();
      await tx.sop.deleteMany();
      await tx.document.deleteMany();
      await tx.task.deleteMany();
      await tx.inventoryItem.deleteMany();
      await tx.supplier.deleteMany();
      await tx.expense.deleteMany();
      await tx.payment.deleteMany();
      await tx.invoiceItem.deleteMany();
      await tx.invoice.deleteMany();
      await tx.shipment.deleteMany();
      await tx.capa.deleteMany();
      await tx.defect.deleteMany();
      await tx.qualityInspection.deleteMany();
      await tx.printJob.deleteMany();
      await tx.rndExperiment.deleteMany();
      await tx.rndProject.deleteMany();
      await tx.printProfile.deleteMany();
      await tx.calibration.deleteMany();
      await tx.filamentSpool.deleteMany();
      await tx.material.deleteMany();
      await tx.printerMaintenance.deleteMany();
      await tx.printer.deleteMany();
      await tx.designFile.deleteMany();
      await tx.productVersion.deleteMany();
      await tx.orderItem.deleteMany();
      await tx.order.deleteMany();
      await tx.quoteItem.deleteMany();
      await tx.quote.deleteMany();
      await tx.complaint.deleteMany();
      await tx.lead.deleteMany();
      await tx.customer.deleteMany();
      await tx.product.deleteMany();
    });

    invalidateNotificationSyncCache();

    return NextResponse.json({
      success: true,
      message: 'All operational and dummy data cleared. Accounts and studio settings were preserved.',
    });
  } catch (error: any) {
    console.error('Clear data error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to clear operational data.' },
      { status: 500 }
    );
  }
}
