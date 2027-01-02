import { db, withDbRetry } from '@/lib/db';

const globalForNotifSync = globalThis as unknown as {
  lastNotifSyncAt?: number;
  notifSyncPromise?: Promise<void> | null;
};

const SYNC_THROTTLE_MS = 60_000;

export async function createNotificationSafe(input: {
  type: string;
  title: string;
  message: string;
  entityType?: string | null;
  entityId?: string | null;
  deduplicateUnread?: boolean;
}): Promise<void> {
  try {
    if (input.deduplicateUnread && input.entityType && input.entityId) {
      const existing = await withDbRetry(() =>
        db.notification.findFirst({
          where: {
            type: input.type,
            entityType: input.entityType,
            entityId: input.entityId,
            isRead: false,
          },
          select: { id: true },
        })
      );
      if (existing) {
        await withDbRetry(() =>
          db.notification.update({
            where: { id: existing.id },
            data: { title: input.title, message: input.message },
          })
        );
        return;
      }
    }

    await withDbRetry(() =>
      db.notification.create({
        data: {
          type: input.type,
          title: input.title,
          message: input.message,
          entityType: input.entityType ?? null,
          entityId: input.entityId ?? null,
        },
      })
    );
  } catch (err) {
    console.error('Notification write failed:', err);
  }
}

/**
 * Keeps the Notification table live & synchronized with real operational state.
 * - Creates unread alerts for active anomalies (low stock, overdue orders/invoices,
 *   printer errors/maintenance, failed QC, open CAPAs, overdue calibrations/tasks)
 * - Auto-resolves (marks read) condition-based alerts when the issue is fixed
 * - Throttled in-memory so frequent polling stays fast and cheap
 */
export async function syncOperationalNotifications(force: boolean = false): Promise<void> {
  const now = Date.now();
  if (
    !force &&
    globalForNotifSync.lastNotifSyncAt &&
    now - globalForNotifSync.lastNotifSyncAt < SYNC_THROTTLE_MS
  ) {
    return;
  }

  if (globalForNotifSync.notifSyncPromise) {
    return globalForNotifSync.notifSyncPromise;
  }

  const run = async () => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const [
        spools,
        inventoryItems,
        overdueOrders,
        overdueInvoices,
        alertPrinters,
        openCapas,
        overdueCalibrations,
        overdueTasks,
        recentFailedQc,
        unreadNotifs,
      ] = await Promise.all([
        db.filamentSpool.findMany({
          where: { status: { notIn: ['ARCHIVED'] } },
          select: {
            id: true,
            spoolCode: true,
            brand: true,
            material: true,
            color: true,
            currentWeightG: true,
            reorderLevelG: true,
            status: true,
          },
        }),
        db.inventoryItem.findMany({
          select: {
            id: true,
            sku: true,
            itemName: true,
            quantity: true,
            reorderLevel: true,
            unit: true,
            status: true,
          },
        }),
        db.order.findMany({
          where: {
            overallStatus: { notIn: ['COMPLETED', 'DELIVERED', 'CANCELLED'] },
            dueDate: { lt: today },
          },
          select: { id: true, orderNumber: true, dueDate: true, overallStatus: true },
          take: 25,
        }),
        db.invoice.findMany({
          where: {
            status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
            balanceDue: { gt: 0 },
            dueDate: { lt: today },
          },
          select: { id: true, invoiceNumber: true, balanceDue: true, dueDate: true, status: true },
          take: 25,
        }),
        db.printer.findMany({
          where: { status: { in: ['ERROR', 'MAINTENANCE', 'OFFLINE'] } },
          select: { id: true, printerCode: true, name: true, status: true },
          take: 20,
        }),
        db.capa.findMany({
          where: { status: { in: ['OPEN', 'IN_PROGRESS'] } },
          select: { id: true, capaCode: true, problemStatement: true, dueDate: true },
          take: 20,
        }),
        db.calibration.findMany({
          where: {
            OR: [
              { result: 'FAILED' },
              { nextCalibrationDue: { lt: today } },
            ],
          },
          include: { printer: { select: { name: true } } },
          take: 20,
        }),
        db.task.findMany({
          where: {
            status: { not: 'DONE' },
            dueDate: { lt: today },
            priority: { in: ['HIGH', 'URGENT'] },
          },
          select: { id: true, title: true, priority: true, dueDate: true },
          take: 20,
        }),
        db.qualityInspection.findMany({
          where: {
            result: { in: ['FAILED', 'REWORK_REQUIRED'] },
            inspectionDate: { gte: new Date(Date.now() - 14 * 86400000) },
          },
          select: { id: true, qcCode: true, defectType: true, result: true },
          take: 15,
        }),
        db.notification.findMany({
          where: { isRead: false },
          select: { id: true, type: true, entityType: true, entityId: true },
        }),
      ]);

      // Track existing unread condition keys to avoid duplicates
      const unreadMap = new Map<string, string>();
      for (const n of unreadNotifs) {
        if (n.entityType && n.entityId) {
          unreadMap.set(`${n.type}:${n.entityType}:${n.entityId}`, n.id);
        }
      }

      const activeKeys = new Set<string>();
      const toCreate: Array<{
        type: string;
        title: string;
        message: string;
        entityType: string;
        entityId: string;
      }> = [];

      const queueAlert = (
        type: string,
        entityType: string,
        entityId: string,
        title: string,
        message: string
      ) => {
        const key = `${type}:${entityType}:${entityId}`;
        activeKeys.add(key);
        if (!unreadMap.has(key)) {
          toCreate.push({ type, entityType, entityId, title, message });
        }
      };

      // 1. Low / Empty Filament Spools
      for (const s of spools) {
        if (s.status === 'LOW' || s.status === 'EMPTY' || s.currentWeightG <= s.reorderLevelG) {
          queueAlert(
            'LOW_STOCK',
            'FilamentSpool',
            s.id,
            s.currentWeightG <= 0 ? `Spool Empty: ${s.spoolCode}` : `Low Filament: ${s.spoolCode}`,
            `${s.brand} ${s.material} (${s.color}) has ${Math.max(0, Math.round(s.currentWeightG))}g remaining (reorder: ${s.reorderLevelG}g).`
          );
        }
      }

      // 2. Low / Critical / Out-of-Stock Inventory Items
      for (const item of inventoryItems) {
        if (item.quantity <= item.reorderLevel || item.status === 'LOW_STOCK' || item.status === 'OUT_OF_STOCK' || item.status === 'CRITICAL') {
          queueAlert(
            'LOW_STOCK',
            'InventoryItem',
            item.id,
            item.quantity <= 0 ? `Out of Stock: ${item.itemName}` : `Low Inventory: ${item.itemName}`,
            `${item.sku} has ${item.quantity} ${item.unit} left (reorder level: ${item.reorderLevel}).`
          );
        }
      }

      // 3. Overdue Orders
      for (const o of overdueOrders) {
        queueAlert(
          'ORDER_OVERDUE',
          'Order',
          o.id,
          `Order Overdue: ${o.orderNumber}`,
          `Status is ${o.overallStatus.replace(/_/g, ' ')} — was due ${o.dueDate ? new Date(o.dueDate).toLocaleDateString('en-IN') : 'earlier'}.`
        );
      }

      // 4. Overdue Invoices (also mark DB status as OVERDUE if still ISSUED/PARTIALLY_PAID)
      const invIdsToMarkOverdue: string[] = [];
      for (const inv of overdueInvoices) {
        if (inv.status === 'ISSUED') {
          invIdsToMarkOverdue.push(inv.id);
        }
        queueAlert(
          'PAYMENT_DUE',
          'Invoice',
          inv.id,
          `Payment Overdue: ${inv.invoiceNumber}`,
          `Balance of ₹${Math.round(inv.balanceDue).toLocaleString('en-IN')} overdue since ${inv.dueDate ? new Date(inv.dueDate).toLocaleDateString('en-IN') : 'due date'}.`
        );
      }
      if (invIdsToMarkOverdue.length > 0) {
        await db.invoice.updateMany({
          where: { id: { in: invIdsToMarkOverdue } },
          data: { status: 'OVERDUE' },
        });
      }

      // 5. Printers in Error / Maintenance / Offline
      for (const p of alertPrinters) {
        queueAlert(
          'MACHINE_ALERT',
          'Printer',
          p.id,
          `Printer ${p.status}: ${p.name}`,
          `${p.printerCode} is currently ${p.status}. Inspect machine before assigning new print jobs.`
        );
      }

      // 6. Open CAPAs
      for (const c of openCapas) {
        const snippet = (c.problemStatement || 'Corrective action pending review').slice(0, 80);
        queueAlert(
          'CAPA_DUE',
          'Capa',
          c.id,
          `CAPA Open: ${c.capaCode}`,
          `${snippet}${c.dueDate ? ` (Due: ${new Date(c.dueDate).toLocaleDateString('en-IN')})` : ''}`
        );
      }

      // 7. Failed / Overdue Calibrations
      for (const cal of overdueCalibrations) {
        queueAlert(
          'CALIBRATION_DUE',
          'Calibration',
          cal.id,
          cal.result === 'FAILED' ? `Calibration Failed: ${cal.calibrationCode}` : `Calibration Due: ${cal.printer?.name || cal.calibrationCode}`,
          `${cal.printer?.name || 'Printer'} — ${cal.parameterName} (${cal.material}) requires recalibration.`
        );
      }

      // 8. Overdue High/Urgent Tasks
      for (const t of overdueTasks) {
        queueAlert(
          'TASK_OVERDUE',
          'Task',
          t.id,
          `Overdue ${t.priority} Task`,
          `${t.title} was due ${t.dueDate ? new Date(t.dueDate).toLocaleDateString('en-IN') : 'earlier'}.`
        );
      }

      // 9. Recent Failed/Rework QC Inspections
      for (const qc of recentFailedQc) {
        queueAlert(
          'QC_FAILURE',
          'QualityInspection',
          qc.id,
          `QC ${qc.result.replace(/_/g, ' ')}: ${qc.qcCode}`,
          `Defect recorded: ${(qc.defectType || 'Quality variance').replace(/_/g, ' ')}. Review inspection log.`
        );
      }

      // Check existing history so we don't resurrect alerts the user already dismissed/read
      // EXCEPT for live critical conditions we only skip if the exact alert was created within the last 1 hour and marked read
      if (toCreate.length > 0) {
        const recentRead = await db.notification.findMany({
          where: {
            isRead: true,
            createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
          },
          select: { type: true, entityType: true, entityId: true },
        });
        const recentlyAcknowledged = new Set(
          recentRead
            .filter((n) => n.entityType && n.entityId)
            .map((n) => `${n.type}:${n.entityType}:${n.entityId}`)
        );

        const filteredCreates = toCreate.filter(
          (n) => !recentlyAcknowledged.has(`${n.type}:${n.entityType}:${n.entityId}`)
        );

        if (filteredCreates.length > 0) {
          await db.notification.createMany({
            data: filteredCreates,
          });
        }
      }

      // Auto-resolve condition alerts whose underlying issue is no longer active
      const autoResolveTypes = new Set([
        'LOW_STOCK',
        'ORDER_OVERDUE',
        'PAYMENT_DUE',
        'MACHINE_ALERT',
        'CAPA_DUE',
        'TASK_OVERDUE',
      ]);
      const resolvedIds: string[] = [];
      for (const n of unreadNotifs) {
        if (n.entityType && n.entityId && autoResolveTypes.has(n.type)) {
          const key = `${n.type}:${n.entityType}:${n.entityId}`;
          if (!activeKeys.has(key)) {
            resolvedIds.push(n.id);
          }
        }
      }
      if (resolvedIds.length > 0) {
        await db.notification.updateMany({
          where: { id: { in: resolvedIds } },
          data: { isRead: true },
        });
      }

      globalForNotifSync.lastNotifSyncAt = Date.now();
    } catch (err) {
      console.error('syncOperationalNotifications error:', err);
    } finally {
      globalForNotifSync.notifSyncPromise = null;
    }
  };

  globalForNotifSync.notifSyncPromise = run();
  return globalForNotifSync.notifSyncPromise;
}

export function invalidateNotificationSyncCache() {
  globalForNotifSync.lastNotifSyncAt = 0;
}
