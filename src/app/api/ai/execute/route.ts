import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { verifySessionToken, COOKIE_NAME } from '@/lib/session';
import { saveSystemSettings } from '@/lib/settings';
import { safeFloat, safeDate, nextSequentialCode, handlePrismaError } from '@/lib/api-helpers';
import { createNotificationSafe, invalidateNotificationSyncCache } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get(COOKIE_NAME)?.value;
    const session = token ? await verifySessionToken(token) : null;
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized. Please sign in.' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const type = String(body.type || '');
    const payload = body.payload && typeof body.payload === 'object' ? body.payload : {};

    const isOwnerOrAdmin = session.role === 'OWNER' || session.role === 'ADMIN';
    if (session.role !== 'OWNER' && session.canEdit === false) {
      return NextResponse.json({ success: false, error: 'Forbidden: Your account has read-only access.' }, { status: 403 });
    }

    switch (type) {
      case 'create_task': {
        const title = String(payload.title || '').trim();
        if (!title) return NextResponse.json({ success: false, error: 'Task title is required.' }, { status: 400 });
        const task = await db.task.create({
          data: {
            title,
            description: payload.description || null,
            priority: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(String(payload.priority).toUpperCase())
              ? String(payload.priority).toUpperCase()
              : 'MEDIUM',
            status: 'TODO',
            dueDate: safeDate(payload.dueDate) || new Date(),
          },
        });
        invalidateNotificationSyncCache();
        return NextResponse.json({ success: true, message: `Task "${task.title}" created.`, href: '/tasks', scope: 'tasks', recordId: task.id });
      }

      case 'complete_task': {
        const taskId = String(payload.taskId || '');
        if (!taskId) return NextResponse.json({ success: false, error: 'Task ID missing.' }, { status: 400 });
        const task = await db.task.update({ where: { id: taskId }, data: { status: 'DONE' } });
        invalidateNotificationSyncCache();
        return NextResponse.json({ success: true, message: `Task "${task.title}" marked DONE.`, href: '/tasks', scope: 'tasks', recordId: task.id });
      }

      case 'create_lead': {
        const name = String(payload.name || '').trim();
        if (!name) return NextResponse.json({ success: false, error: 'Lead name is required.' }, { status: 400 });
        const leadCode = await nextSequentialCode({
          findExisting: () => db.lead.findMany({ select: { leadCode: true } }),
          field: 'leadCode',
          prefix: 'LD',
          pad: 4,
          includeYear: true,
        });
        const lead = await db.lead.create({
          data: {
            leadCode,
            name,
            company: payload.company || null,
            phone: payload.phone || null,
            email: payload.email || null,
            requirement: payload.requirement || null,
            budget: Math.max(0, safeFloat(payload.budget, 0)),
            source: payload.source || 'DIRECT',
            status: 'NEW',
          },
        });
        return NextResponse.json({ success: true, message: `Lead "${lead.name}" (${lead.leadCode}) created.`, href: '/crm', scope: 'crm', recordId: lead.id });
      }

      case 'create_customer': {
        const name = String(payload.name || '').trim();
        if (!name) return NextResponse.json({ success: false, error: 'Customer name is required.' }, { status: 400 });
        const customerCode = await nextSequentialCode({
          findExisting: () => db.customer.findMany({ select: { customerCode: true } }),
          field: 'customerCode',
          prefix: 'CUST',
          pad: 3,
          includeYear: false,
        });
        const customer = await db.customer.create({
          data: {
            customerCode,
            name,
            company: payload.company || null,
            phone: payload.phone || null,
            email: payload.email || null,
            gstin: payload.gstin || null,
            city: payload.city || null,
            customerType: payload.customerType || 'B2B',
            status: 'ACTIVE',
          },
        });
        return NextResponse.json({ success: true, message: `Customer "${customer.name}" (${customer.customerCode}) created.`, href: '/customers', scope: 'customers', recordId: customer.id });
      }

      case 'create_expense': {
        const amount = safeFloat(payload.amount, 0);
        if (amount <= 0) return NextResponse.json({ success: false, error: 'Expense amount must be > 0.' }, { status: 400 });
        const expenseCode = await nextSequentialCode({
          findExisting: () => db.expense.findMany({ select: { expenseCode: true } }),
          field: 'expenseCode',
          prefix: 'EXP',
          pad: 4,
          includeYear: true,
        });
        const expense = await db.expense.create({
          data: {
            expenseCode,
            category: String(payload.category || 'OTHER').toUpperCase(),
            description: String(payload.description || 'Studio expense').trim(),
            amount,
            paymentMethod: String(payload.paymentMethod || 'UPI').toUpperCase(),
            expenseDate: new Date(),
          },
        });
        return NextResponse.json({ success: true, message: `Expense ${expense.expenseCode} (₹${amount}) recorded.`, href: '/finance', scope: 'finance', recordId: expense.id });
      }

      case 'create_printer': {
        const name = String(payload.name || '').trim();
        if (!name) return NextResponse.json({ success: false, error: 'Printer name is required.' }, { status: 400 });
        const printerCode = await nextSequentialCode({
          findExisting: () => db.printer.findMany({ select: { printerCode: true } }),
          field: 'printerCode',
          prefix: 'PRT',
          pad: 3,
          includeYear: false,
        });
        const printer = await db.printer.create({
          data: {
            printerCode,
            name,
            model: payload.model || null,
            manufacturer: payload.manufacturer || null,
            location: payload.location || null,
            nozzleSize: safeFloat(payload.nozzleSize, 0.4),
            status: payload.status || 'AVAILABLE',
          },
        });
        invalidateNotificationSyncCache();
        return NextResponse.json({ success: true, message: `Printer "${printer.name}" (${printer.printerCode}) added.`, href: '/printers', scope: 'printers', recordId: printer.id });
      }

      case 'update_printer_status': {
        const printerId = String(payload.printerId || '');
        const status = String(payload.status || '').toUpperCase();
        if (!printerId || !['AVAILABLE', 'PRINTING', 'MAINTENANCE', 'CALIBRATION', 'OFFLINE', 'ERROR'].includes(status)) {
          return NextResponse.json({ success: false, error: 'Invalid printer or status.' }, { status: 400 });
        }
        const printer = await db.printer.update({ where: { id: printerId }, data: { status } });
        if (['ERROR', 'MAINTENANCE', 'OFFLINE'].includes(status)) {
          await createNotificationSafe({
            type: 'MACHINE_ALERT',
            entityType: 'Printer',
            entityId: printer.id,
            title: `Printer ${status}: ${printer.name}`,
            message: `${printer.printerCode} status updated to ${status} via LAYERS AI.`,
            deduplicateUnread: true,
          });
        }
        invalidateNotificationSyncCache();
        return NextResponse.json({ success: true, message: `${printer.name} set to ${status}.`, href: '/printers', scope: 'printers', recordId: printer.id });
      }

      case 'delete_printer': {
        if (session.role !== 'OWNER' && session.canDelete === false) {
          return NextResponse.json({ success: false, error: 'Forbidden: Delete permission required.' }, { status: 403 });
        }
        const printerId = String(payload.printerId || '');
        await db.$transaction(async (tx) => {
          await tx.task.updateMany({ where: { printerId }, data: { printerId: null } });
          await tx.printerMaintenance.deleteMany({ where: { printerId } });
          if (payload.force) {
            const jobs = await tx.printJob.findMany({ where: { printerId }, select: { id: true } });
            const cals = await tx.calibration.findMany({ where: { printerId }, select: { id: true } });
            if (jobs.length) {
              await tx.qualityInspection.updateMany({
                where: { printJobId: { in: jobs.map((j) => j.id) } },
                data: { printJobId: null },
              });
              await tx.printJob.deleteMany({ where: { id: { in: jobs.map((j) => j.id) } } });
            }
            if (cals.length) {
              await tx.printProfile.updateMany({
                where: { calibrationId: { in: cals.map((c) => c.id) } },
                data: { calibrationId: null },
              });
              await tx.rndExperiment.updateMany({
                where: { calibrationId: { in: cals.map((c) => c.id) } },
                data: { calibrationId: null },
              });
              await tx.calibration.deleteMany({ where: { id: { in: cals.map((c) => c.id) } } });
            }
          }
          await tx.notification.deleteMany({ where: { entityType: 'Printer', entityId: printerId } });
          await tx.printer.delete({ where: { id: printerId } });
        });
        invalidateNotificationSyncCache();
        return NextResponse.json({ success: true, message: 'Printer removed cleanly.', href: '/printers', scope: 'printers' });
      }

      case 'create_spool': {
        const spoolCode = await nextSequentialCode({
          findExisting: () => db.filamentSpool.findMany({ select: { spoolCode: true } }),
          field: 'spoolCode',
          prefix: 'SPL',
          pad: 3,
          includeYear: false,
        });
        const initialWeightG = Math.max(1, safeFloat(payload.initialWeightG, 1000));
        const spoolCost = Math.max(0, safeFloat(payload.spoolCost, 0));
        const spool = await db.filamentSpool.create({
          data: {
            spoolCode,
            brand: String(payload.brand || 'Generic'),
            material: String(payload.material || 'PLA'),
            color: String(payload.color || 'Black'),
            initialWeightG,
            currentWeightG: initialWeightG,
            spoolCost,
            costPerGram: initialWeightG > 0 ? Math.round((spoolCost / initialWeightG) * 1000) / 1000 : 0,
            storageLocation: payload.storageLocation || null,
            status: 'IN_STOCK',
          },
        });
        invalidateNotificationSyncCache();
        return NextResponse.json({ success: true, message: `Spool ${spool.spoolCode} added.`, href: '/filament', scope: 'filament', recordId: spool.id });
      }

      case 'update_spool_weight': {
        const spoolId = String(payload.spoolId || '');
        const weight = Math.max(0, safeFloat(payload.currentWeightG, 0));
        const existing = await db.filamentSpool.findUnique({ where: { id: spoolId } });
        if (!existing) return NextResponse.json({ success: false, error: 'Spool not found.' }, { status: 404 });
        const status = weight <= 0 ? 'EMPTY' : weight <= existing.reorderLevelG ? 'LOW' : 'IN_STOCK';
        const spool = await db.filamentSpool.update({
          where: { id: spoolId },
          data: { currentWeightG: weight, status },
        });
        invalidateNotificationSyncCache();
        return NextResponse.json({ success: true, message: `Spool ${spool.spoolCode} updated to ${weight}g (${status}).`, href: '/filament', scope: 'filament', recordId: spool.id });
      }

      case 'adjust_inventory': {
        const delta = safeFloat(payload.delta, 0);
        const target = payload.sku
          ? await db.inventoryItem.findFirst({ where: { sku: { equals: String(payload.sku), mode: 'insensitive' } } })
          : payload.itemName
          ? await db.inventoryItem.findFirst({ where: { itemName: { contains: String(payload.itemName), mode: 'insensitive' } } })
          : null;
        if (!target) return NextResponse.json({ success: false, error: 'Inventory item not found.' }, { status: 404 });
        const nextQty = Math.max(0, target.quantity + delta);
        const status = nextQty <= 0 ? 'OUT_OF_STOCK' : nextQty <= target.reorderLevel * 0.5 ? 'CRITICAL' : nextQty <= target.reorderLevel ? 'LOW_STOCK' : 'IN_STOCK';
        await db.inventoryItem.update({
          where: { id: target.id },
          data: { quantity: nextQty, totalValue: Math.round(nextQty * target.unitCost * 100) / 100, status },
        });
        invalidateNotificationSyncCache();
        return NextResponse.json({ success: true, message: `${target.itemName} adjusted to ${nextQty} ${target.unit}.`, href: '/inventory', scope: 'inventory', recordId: target.id });
      }

      case 'update_order_status': {
        const orderId = String(payload.orderId || '');
        const overallStatus = String(payload.overallStatus || '').toUpperCase();
        const order = await db.order.update({ where: { id: orderId }, data: { overallStatus } });
        invalidateNotificationSyncCache();
        return NextResponse.json({ success: true, message: `Order ${order.orderNumber} set to ${overallStatus}.`, href: `/orders/${order.id}`, scope: 'orders', recordId: order.id });
      }

      case 'mark_invoice_paid': {
        const invoiceId = String(payload.invoiceId || '');
        const inv = await db.$transaction(async (tx) => {
          const existing = await tx.invoice.findUnique({ where: { id: invoiceId } });
          if (!existing) throw Object.assign(new Error('Not found'), { code: 'P2025' });
          const updated = await tx.invoice.update({
            where: { id: invoiceId },
            data: { status: 'PAID', amountPaid: existing.grandTotal, balanceDue: 0 },
          });
          if (updated.orderId) {
            await tx.order.update({ where: { id: updated.orderId }, data: { paymentStatus: 'PAID' } });
          }
          return updated;
        });
        invalidateNotificationSyncCache();
        return NextResponse.json({ success: true, message: `Invoice ${inv.invoiceNumber} marked PAID.`, href: '/finance', scope: 'finance', recordId: inv.id });
      }

      case 'mark_all_notifications_read': {
        await db.notification.updateMany({ where: { isRead: false }, data: { isRead: true } });
        return NextResponse.json({ success: true, message: 'All unread alerts marked as read.', href: '/', scope: 'notifications' });
      }

      case 'update_settings': {
        if (!isOwnerOrAdmin) {
          return NextResponse.json({ success: false, error: 'Forbidden: Only Owner or Admin can modify studio settings.' }, { status: 403 });
        }
        const allowed: Record<string, any> = {};
        if (payload.gstEnabled !== undefined) allowed.gstEnabled = Boolean(payload.gstEnabled);
        if (payload.defaultGstRate !== undefined) allowed.defaultGstRate = Math.max(0, safeFloat(payload.defaultGstRate, 18));
        if (payload.electricityRatePerKwh !== undefined) allowed.electricityRatePerKwh = Math.max(0, safeFloat(payload.electricityRatePerKwh, 9.5));
        if (payload.laborRatePerHour !== undefined) allowed.laborRatePerHour = Math.max(0, safeFloat(payload.laborRatePerHour, 180));
        if (payload.defaultMarginPercent !== undefined) allowed.defaultMarginPercent = Math.max(0, safeFloat(payload.defaultMarginPercent, 45));
        if (payload.companyName) allowed.companyName = String(payload.companyName);
        await saveSystemSettings(allowed);
        return NextResponse.json({ success: true, message: 'Studio Settings updated.', href: '/settings', scope: 'settings' });
      }

      case 'create_qc_inspection': {
        const qcCode = await nextSequentialCode({
          findExisting: () => db.qualityInspection.findMany({ select: { qcCode: true } }),
          field: 'qcCode',
          prefix: 'QC',
          pad: 4,
          includeYear: true,
        });
        const result = ['PASSED', 'FAILED', 'REWORK_REQUIRED'].includes(String(payload.result).toUpperCase())
          ? String(payload.result).toUpperCase()
          : 'PASSED';
        const qc = await db.qualityInspection.create({
          data: {
            qcCode,
            inspectionStage: 'FINAL',
            specification: String(payload.specification || 'General QC Inspection'),
            result,
            severity: result === 'PASSED' ? 'MINOR' : 'MAJOR',
            defectType: result === 'FAILED' ? String(payload.defectType || 'DIMENSIONAL') : null,
            notes: payload.notes || null,
          },
        });
        if (result === 'FAILED' && qc.defectType) {
          await db.defect.create({
            data: {
              inspectionId: qc.id,
              defectType: qc.defectType,
              severity: 'MAJOR',
              costImpact: Math.max(0, safeFloat(payload.costImpact, 0)),
              description: payload.notes || qc.specification,
            },
          });
        }
        invalidateNotificationSyncCache();
        return NextResponse.json({ success: true, message: `QC Inspection ${qc.qcCode} (${result}) logged.`, href: '/quality', scope: 'quality', recordId: qc.id });
      }

      case 'clear_all_data': {
        if (!isOwnerOrAdmin) {
          return NextResponse.json({ success: false, error: 'Forbidden: Only Owner or Admin can clear operational data.' }, { status: 403 });
        }
        if (payload.confirm !== 'CLEAR ALL DATA') {
          return NextResponse.json({ success: false, error: 'Missing explicit confirmation.' }, { status: 400 });
        }
        await db.$transaction(async (tx) => {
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
        return NextResponse.json({ success: true, message: 'All dummy & operational data cleared. Accounts & Settings preserved.', href: '/', scope: 'all' });
      }

      default:
        return NextResponse.json({ success: false, error: `Unsupported action type: ${type}` }, { status: 400 });
    }
  } catch (error: any) {
    return handlePrismaError(error, 'Failed to execute AI action');
  }
}
