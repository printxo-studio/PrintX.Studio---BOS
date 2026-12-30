import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { db } from '@/lib/db';
import { getSystemSettings } from '@/lib/settings';
import { syncOperationalNotifications } from '@/lib/notifications';
import { formatCurrency } from '@/lib/calculations';

export const dynamic = 'force-dynamic';

export interface AiActionProposal {
  id: string;
  type:
    | 'create_task'
    | 'complete_task'
    | 'create_lead'
    | 'create_customer'
    | 'create_expense'
    | 'create_printer'
    | 'update_printer_status'
    | 'delete_printer'
    | 'create_spool'
    | 'update_spool_weight'
    | 'adjust_inventory'
    | 'update_order_status'
    | 'mark_invoice_paid'
    | 'mark_all_notifications_read'
    | 'update_settings'
    | 'create_qc_inspection'
    | 'clear_all_data';
  title: string;
  summary: string;
  risk: 'low' | 'medium' | 'high';
  href: string;
  fields: Array<{ label: string; value: string }>;
  payload: Record<string, any>;
}

const makeAction = (
  action: Omit<AiActionProposal, 'id'>
): AiActionProposal => ({
  id: crypto.randomUUID(),
  ...action,
});

async function buildLiveContext() {
  await syncOperationalNotifications(false);

  const [
    settings,
    orders,
    quotes,
    customers,
    leads,
    invoices,
    payments,
    expenses,
    printers,
    jobs,
    spools,
    inventory,
    inspections,
    defects,
    complaints,
    capas,
    calibrations,
    profiles,
    shipments,
    tasks,
    sops,
    documents,
    notifications,
  ] = await Promise.all([
    getSystemSettings(),
    db.order.findMany({
      include: { customer: { select: { name: true } } },
      orderBy: { orderDate: 'desc' },
      take: 40,
    }),
    db.quote.findMany({
      include: { customer: { select: { name: true } } },
      orderBy: { date: 'desc' },
      take: 30,
    }),
    db.customer.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
    db.lead.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
    db.invoice.findMany({
      include: { customer: { select: { name: true } } },
      orderBy: { invoiceDate: 'desc' },
      take: 40,
    }),
    db.payment.findMany({
      orderBy: { paymentDate: 'desc' },
      take: 40,
    }),
    db.expense.findMany({
      orderBy: { expenseDate: 'desc' },
      take: 40,
    }),
    db.printer.findMany({
      orderBy: { printerCode: 'asc' },
    }),
    db.printJob.findMany({
      include: { printer: { select: { name: true } }, product: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
    db.filamentSpool.findMany({
      orderBy: { currentWeightG: 'asc' },
      take: 40,
    }),
    db.inventoryItem.findMany({
      orderBy: { quantity: 'asc' },
      take: 40,
    }),
    db.qualityInspection.findMany({
      orderBy: { inspectionDate: 'desc' },
      take: 30,
    }),
    db.defect.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
    db.complaint.findMany({
      orderBy: { date: 'desc' },
      take: 20,
    }),
    db.capa.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    db.calibration.findMany({
      include: { printer: { select: { name: true } } },
      orderBy: { date: 'desc' },
      take: 20,
    }),
    db.printProfile.findMany({
      take: 20,
    }),
    db.shipment.findMany({
      include: { order: { select: { orderNumber: true } } },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    db.task.findMany({
      orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
      take: 30,
    }),
    db.sop.findMany({ take: 20 }),
    db.document.findMany({ take: 20 }),
    db.notification.findMany({
      where: { isRead: false },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
  ]);

  const activeInvoices = invoices.filter((i) => i.status !== 'CANCELLED' && i.status !== 'DRAFT');
  const totalRevenue = activeInvoices.reduce((s, i) => s + (i.grandTotal || 0), 0);
  const totalExpenses = expenses.reduce((s, e) => s + (e.amount || 0), 0);
  const netProfit = totalRevenue - totalExpenses;
  const marginPct = totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 1000) / 10 : 0;
  const confirmedPaid = payments.filter((p) => p.status === 'CONFIRMED').reduce((s, p) => s + (p.amount || 0), 0);
  const receivables = activeInvoices
    .filter((i) => ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'].includes(i.status))
    .reduce((s, i) => s + Math.max(0, i.balanceDue || 0), 0);
  const unpaidInvoices = activeInvoices.filter((i) => ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'].includes(i.status));
  const lowSpools = spools.filter((s) => s.status !== 'ARCHIVED' && (s.status === 'LOW' || s.status === 'EMPTY' || s.currentWeightG <= s.reorderLevelG));
  const lowInventory = inventory.filter((i) => i.quantity <= i.reorderLevel || ['LOW_STOCK', 'CRITICAL', 'OUT_OF_STOCK'].includes(i.status));
  const openTasks = tasks.filter((t) => t.status !== 'DONE');
  const openCapas = capas.filter((c) => ['OPEN', 'IN_PROGRESS'].includes(c.status));
  const openComplaints = complaints.filter((c) => !['RESOLVED', 'CLOSED'].includes(c.status));
  const passedQc = inspections.filter((q) => q.result === 'PASSED').length;
  const fpy = inspections.length > 0 ? Math.round((passedQc / inspections.length) * 1000) / 10 : null;
  const activeJobs = jobs.filter((j) => ['PRINTING', 'SCHEDULED', 'QUEUED', 'PAUSED'].includes(j.status));
  const failedJobs = jobs.filter((j) => ['FAILED', 'REPRINT'].includes(j.status));
  const openQuotes = quotes.filter((q) => ['DRAFT', 'SENT', 'VIEWED', 'NEGOTIATION'].includes(q.status));
  const pipelineVal = openQuotes.reduce((s, q) => s + (q.grandTotal || 0), 0);
  const scrapCost = defects.reduce((s, d) => s + (d.costImpact || 0), 0);

  return {
    settings,
    orders,
    quotes,
    customers,
    leads,
    invoices,
    activeInvoices,
    unpaidInvoices,
    payments,
    expenses,
    printers,
    jobs,
    activeJobs,
    failedJobs,
    spools,
    lowSpools,
    inventory,
    lowInventory,
    inspections,
    defects,
    complaints,
    openComplaints,
    capas,
    openCapas,
    calibrations,
    profiles,
    shipments,
    tasks,
    openTasks,
    sops,
    documents,
    notifications,
    summary: {
      totalRevenue,
      totalExpenses,
      netProfit,
      marginPct,
      confirmedPaid,
      receivables,
      pipelineVal,
      fpy,
      scrapCost,
    },
  };
}

function buildCompactPromptSnapshot(ctx: Awaited<ReturnType<typeof buildLiveContext>>) {
  return {
    studio: {
      companyName: ctx.settings.companyName,
      currency: ctx.settings.defaultCurrency,
      gstEnabled: ctx.settings.gstEnabled,
      defaultGstRate: ctx.settings.defaultGstRate,
      electricityRatePerKwh: ctx.settings.electricityRatePerKwh,
      laborRatePerHour: ctx.settings.laborRatePerHour,
      defaultMarginPercent: ctx.settings.defaultMarginPercent,
    },
    metrics: ctx.summary,
    counts: {
      orders: ctx.orders.length,
      quotes: ctx.quotes.length,
      customers: ctx.customers.length,
      leads: ctx.leads.length,
      printers: ctx.printers.length,
      jobs: ctx.jobs.length,
      activeJobs: ctx.activeJobs.length,
      spools: ctx.spools.length,
      lowSpools: ctx.lowSpools.length,
      inventory: ctx.inventory.length,
      lowInventory: ctx.lowInventory.length,
      inspections: ctx.inspections.length,
      defects: ctx.defects.length,
      openTasks: ctx.openTasks.length,
      openCapas: ctx.openCapas.length,
      openComplaints: ctx.openComplaints.length,
      calibrations: ctx.calibrations.length,
      profiles: ctx.profiles.length,
      unreadAlerts: ctx.notifications.length,
      sops: ctx.sops.length,
      documents: ctx.documents.length,
    },
    printers: ctx.printers.slice(0, 15).map((p) => ({
      id: p.id,
      code: p.printerCode,
      name: p.name,
      status: p.status,
      nozzle: p.nozzleSize,
      hours: p.totalPrintHours,
      location: p.location,
    })),
    recentOrders: ctx.orders.slice(0, 10).map((o) => ({
      orderNumber: o.orderNumber,
      customer: o.customer?.name,
      status: o.overallStatus,
      payment: o.paymentStatus,
      total: o.totalAmount,
      dueDate: o.dueDate,
    })),
    unpaidInvoices: ctx.unpaidInvoices.slice(0, 10).map((i) => ({
      invoiceNumber: i.invoiceNumber,
      customer: i.customer?.name,
      status: i.status,
      balanceDue: i.balanceDue,
      grandTotal: i.grandTotal,
    })),
    lowSpools: ctx.lowSpools.slice(0, 10).map((s) => ({
      code: s.spoolCode,
      brand: s.brand,
      material: s.material,
      color: s.color,
      weightG: s.currentWeightG,
      reorderG: s.reorderLevelG,
    })),
    spools: ctx.spools.slice(0, 15).map((s) => ({
      code: s.spoolCode,
      brand: s.brand,
      material: s.material,
      color: s.color,
      weightG: s.currentWeightG,
      status: s.status,
    })),
    lowInventory: ctx.lowInventory.slice(0, 10).map((i) => ({
      sku: i.sku,
      name: i.itemName,
      qty: i.quantity,
      unit: i.unit,
      reorder: i.reorderLevel,
    })),
    openTasks: ctx.openTasks.slice(0, 12).map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority,
      status: t.status,
      dueDate: t.dueDate,
    })),
    defects: ctx.defects.slice(0, 10).map((d) => ({
      type: d.defectType,
      severity: d.severity,
      costImpact: d.costImpact,
      description: d.description,
    })),
    unreadAlerts: ctx.notifications.slice(0, 10).map((n) => ({
      type: n.type,
      title: n.title,
      message: n.message,
    })),
    leads: ctx.leads.slice(0, 10).map((l) => ({
      leadCode: l.leadCode,
      name: l.name,
      status: l.status,
      budget: l.budget,
    })),
    customers: ctx.customers.slice(0, 10).map((c) => ({
      code: c.customerCode,
      name: c.name,
      company: c.company,
    })),
  };
}

function runSmartLocalChat(
  userText: string,
  ctx: Awaited<ReturnType<typeof buildLiveContext>>
): { reply: string; actions: AiActionProposal[] } {
  const raw = userText.trim();
  const q = raw.toLowerCase();
  const actions: AiActionProposal[] = [];
  const cur = ctx.settings.defaultCurrency || 'INR';
  const fmt = (n: number) => formatCurrency(n, cur);

  // ==============================================================
  // 1. NATURAL LANGUAGE CHANGE / ACTION REQUESTS
  // ==============================================================

  // A. Mark all alerts / notifications read
  if (
    /(mark|clear|dismiss|read)\b.*\b(all\s+)?(alert|notification)/i.test(raw)
  ) {
    actions.push(
      makeAction({
        type: 'mark_all_notifications_read',
        title: 'Mark All Alerts as Read',
        summary: `Marks all ${ctx.notifications.length} unread notification(s) as read.`,
        risk: 'low',
        href: '/',
        fields: [{ label: 'Unread Alerts', value: String(ctx.notifications.length) }],
        payload: {},
      })
    );
    return {
      reply: `I prepared an action to mark all **${ctx.notifications.length}** unread alert(s) as read. Click **Confirm & Apply** below to execute it.`,
      actions,
    };
  }

  // B. Clear all dummy / sample data
  if (/(clear|wipe|reset|delete|remove)\b.*\b(dummy|sample|demo|all)\s*(data|records)/i.test(raw)) {
    actions.push(
      makeAction({
        type: 'clear_all_data',
        title: 'Clear All Dummy / Operational Data',
        summary: 'Removes all operational/sample tables while keeping your login accounts, permissions, and Studio Settings.',
        risk: 'high',
        href: '/settings',
        fields: [
          { label: 'Affected', value: 'Orders, Quotes, Invoices, Printers, Spools, QC, Tasks, Alerts, etc.' },
          { label: 'Preserved', value: 'Users, Team Access, Studio Settings' },
        ],
        payload: { confirm: 'CLEAR ALL DATA' },
      })
    );
    return {
      reply: `⚠️ This will permanently clear all operational and dummy records while **keeping your login accounts and Studio Settings safe**. Review the confirmation card below and click **Confirm & Apply** only if you're ready.`,
      actions,
    };
  }

  // C. Toggle GST or update settings
  if (/\bgst\b/i.test(raw) && /(enable|turn on|activate|disable|turn off|deactivate|off|on|rate|set|\d+%?)/i.test(raw)) {
    const rateMatch = raw.match(/(\d+(?:\.\d+)?)\s*%/);
    const wantsOff = /(disable|turn off|deactivate|\boff\b)/i.test(raw);
    const wantsOn = /(enable|turn on|activate|\bon\b)/i.test(raw);
    const updates: Record<string, any> = {};
    const fields: Array<{ label: string; value: string }> = [];

    if (wantsOff) {
      updates.gstEnabled = false;
      fields.push({ label: 'GST Mode', value: 'OFF (Bill of Supply / Non-GST)' });
    } else if (wantsOn) {
      updates.gstEnabled = true;
      fields.push({ label: 'GST Mode', value: 'ON (Tax Invoice)' });
    }
    if (rateMatch) {
      const rate = parseFloat(rateMatch[1]);
      updates.defaultGstRate = rate;
      fields.push({ label: 'Default GST Rate', value: `${rate}%` });
    }
    if (fields.length > 0) {
      actions.push(
        makeAction({
          type: 'update_settings',
          title: 'Update GST Configuration',
          summary: 'Updates Studio Settings immediately across quotes & invoices.',
          risk: 'medium',
          href: '/settings',
          fields,
          payload: updates,
        })
      );
      return {
        reply: `I'm ready to update your **GST settings**. Confirm the change below to apply it live.`,
        actions,
      };
    }
  }

  // D. Electricity rate / labor rate / margin settings
  const elecMatch = raw.match(/(?:electricity|power)\s*(?:rate|cost)?\s*(?:to|=|:)?\s*[₹$]?\s*(\d+(?:\.\d+)?)/i);
  if (elecMatch) {
    const rate = parseFloat(elecMatch[1]);
    actions.push(
      makeAction({
        type: 'update_settings',
        title: 'Update Electricity Rate',
        summary: `Changes costing electricity rate from ₹${ctx.settings.electricityRatePerKwh}/kWh to ₹${rate}/kWh.`,
        risk: 'low',
        href: '/settings',
        fields: [{ label: 'Electricity Rate', value: `₹${rate} / kWh` }],
        payload: { electricityRatePerKwh: rate },
      })
    );
    return {
      reply: `Ready to update your **electricity costing rate** to **₹${rate}/kWh**. Confirm below to save.`,
      actions,
    };
  }

  const marginMatch = raw.match(/(?:default\s+)?margin\s*(?:to|=|:)?\s*(\d+(?:\.\d+)?)\s*%?/i);
  if (marginMatch && /(set|change|update)/i.test(raw)) {
    const pct = parseFloat(marginMatch[1]);
    actions.push(
      makeAction({
        type: 'update_settings',
        title: 'Update Default Margin',
        summary: `Updates default quoting margin from ${ctx.settings.defaultMarginPercent}% to ${pct}%.`,
        risk: 'low',
        href: '/settings',
        fields: [{ label: 'Default Margin', value: `${pct}%` }],
        payload: { defaultMarginPercent: pct },
      })
    );
    return {
      reply: `Ready to set your **default profit margin** to **${pct}%**. Click **Confirm & Apply** below.`,
      actions,
    };
  }

  // E. Create Task
  const taskMatch = raw.match(/(?:add|create|new|make|schedule)\s+(?:a\s+)?(?:(urgent|high|medium|low)\s+(?:priority\s+)?)?task(?:\s+to|\s*:|\s+for)?\s+(.+)/i);
  if (taskMatch) {
    const priority = (taskMatch[1] || 'MEDIUM').toUpperCase();
    const title = taskMatch[2].replace(/\s+please$/i, '').replace(/[.!]+$/, '').trim();
    const isTomorrow = /\btomorrow\b/i.test(raw);
    const due = isTomorrow ? new Date(Date.now() + 86400000) : new Date();
    actions.push(
      makeAction({
        type: 'create_task',
        title: 'Create Operational Task',
        summary: `Adds a new task to the Tasks board.`,
        risk: 'low',
        href: '/tasks',
        fields: [
          { label: 'Title', value: title },
          { label: 'Priority', value: priority },
          { label: 'Due Date', value: due.toLocaleDateString('en-IN') },
        ],
        payload: { title, priority, dueDate: due.toISOString(), status: 'TODO' },
      })
    );
    return {
      reply: `Got it! Here's the task I'll add for you. Click **Confirm & Apply** to save it.`,
      actions,
    };
  }

  // F. Complete Task
  const doneTaskMatch = raw.match(/(?:complete|finish|close|mark)\s+(?:the\s+)?task\s+["']?(.+?)["']?(?:\s+as\s+done|\s+done|\s+completed)?$/i);
  if (doneTaskMatch) {
    const term = doneTaskMatch[1].trim().toLowerCase();
    const found = ctx.openTasks.find((t) => t.title.toLowerCase().includes(term));
    if (found) {
      actions.push(
        makeAction({
          type: 'complete_task',
          title: 'Complete Task',
          summary: `Marks "${found.title}" as DONE.`,
          risk: 'low',
          href: '/tasks',
          fields: [
            { label: 'Task', value: found.title },
            { label: 'New Status', value: 'DONE' },
          ],
          payload: { taskId: found.id },
        })
      );
      return {
        reply: `Found matching open task **${found.title}**. Click **Confirm & Apply** to mark it done.`,
        actions,
      };
    }
    return {
      reply: `I couldn't find an open task matching **"${doneTaskMatch[1].trim()}"**. Currently open tasks:\n${ctx.openTasks.slice(0, 6).map((t) => `- ${t.title} (${t.priority})`).join('\n') || '- None open right now'}`,
      actions: [],
    };
  }

  // G. Record Expense
  const expMatch = raw.match(/(?:add|log|record|create)\s+(?:an?\s+)?expense(?:\s+of)?\s+[₹$]?\s*(\d+(?:\.\d+)?)\s*(?:for|on|:|-)?\s*(.*)/i);
  if (expMatch) {
    const amount = parseFloat(expMatch[1]);
    const desc = (expMatch[2] || 'Studio expense').trim() || 'Studio expense';
    const cat = /filament|spool|pla|petg|abs|resin/i.test(desc)
      ? 'FILAMENT'
      : /power|electric|bill|bescom/i.test(desc)
      ? 'ELECTRICITY'
      : /nozzle|belt|part|upgrade|machine/i.test(desc)
      ? 'MACHINE'
      : /repair|maint|service/i.test(desc)
      ? 'MAINTENANCE'
      : /pack|box|bubble/i.test(desc)
      ? 'PACKAGING'
      : /ship|courier|delhivery|bluedart/i.test(desc)
      ? 'SHIPPING'
      : 'OTHER';
    actions.push(
      makeAction({
        type: 'create_expense',
        title: 'Record Business Expense',
        summary: `Logs a new expense in Finance.`,
        risk: 'low',
        href: '/finance',
        fields: [
          { label: 'Amount', value: fmt(amount) },
          { label: 'Category', value: cat },
          { label: 'Description', value: desc },
          { label: 'Payment', value: 'UPI' },
        ],
        payload: { amount, category: cat, description: desc, paymentMethod: 'UPI' },
      })
    );
    return {
      reply: `I prepared this expense entry for **${fmt(amount)}** (${cat}). Click **Confirm & Apply** to record it.`,
      actions,
    };
  }

  // H. Printer Status Update
  const prStatusMatch = raw.match(/(?:set|put|mark|change|update)\s+(?:printer\s+)?(.+?)\s+(?:status\s+)?(?:to|as|into|under)\s+(available|printing|maintenance|calibration|offline|error)/i);
  if (prStatusMatch) {
    const targetName = prStatusMatch[1].trim().toLowerCase();
    const newStatus = prStatusMatch[2].toUpperCase();
    const matched = ctx.printers.find(
      (p) =>
        p.name.toLowerCase().includes(targetName) ||
        p.printerCode.toLowerCase().includes(targetName) ||
        (p.model && p.model.toLowerCase().includes(targetName))
    );
    if (matched) {
      actions.push(
        makeAction({
          type: 'update_printer_status',
          title: `Set Printer Status: ${newStatus}`,
          summary: `Changes ${matched.name} (${matched.printerCode}) from ${matched.status} to ${newStatus}.`,
          risk: newStatus === 'ERROR' || newStatus === 'OFFLINE' ? 'medium' : 'low',
          href: '/printers',
          fields: [
            { label: 'Printer', value: `${matched.name} (${matched.printerCode})` },
            { label: 'From → To', value: `${matched.status} → ${newStatus}` },
          ],
          payload: { printerId: matched.id, status: newStatus },
        })
      );
      return {
        reply: `I found **${matched.name}**. Confirm below to update its status to **${newStatus}**.`,
        actions,
      };
    }
    return {
      reply: `I couldn't find a printer matching **"${prStatusMatch[1].trim()}"**.\nYour printers:\n${ctx.printers.map((p) => `- **${p.name}** (${p.printerCode}) — ${p.status}`).join('\n') || '- No printers registered yet'}`,
      actions: [],
    };
  }

  // I. Delete Printer
  const delPrinterMatch = raw.match(/(?:delete|remove)\s+(?:the\s+)?printer\s+(.+)/i);
  if (delPrinterMatch) {
    const targetName = delPrinterMatch[1].replace(/[.!]+$/, '').trim().toLowerCase();
    const matched = ctx.printers.find(
      (p) => p.name.toLowerCase().includes(targetName) || p.printerCode.toLowerCase().includes(targetName)
    );
    if (matched) {
      actions.push(
        makeAction({
          type: 'delete_printer',
          title: `Delete Printer: ${matched.name}`,
          summary: `Permanently deletes ${matched.name} (${matched.printerCode}) and unlinks tasks/maintenance logs.`,
          risk: 'high',
          href: '/printers',
          fields: [
            { label: 'Printer', value: `${matched.name} (${matched.printerCode})` },
            { label: 'Status', value: matched.status },
          ],
          payload: { printerId: matched.id, force: true },
        })
      );
      return {
        reply: `⚠️ I found **${matched.name} (${matched.printerCode})**. Deleting it will also remove its linked jobs, calibrations, and maintenance logs (tasks are kept unlinked). Confirm below to proceed.`,
        actions,
      };
    }
  }

  // J. Add Printer
  const addPrinterMatch = raw.match(/(?:add|create|register)\s+(?:a\s+)?printer\s+(?:named\s+|called\s+)?(.+)/i);
  if (addPrinterMatch) {
    const name = addPrinterMatch[1].replace(/[.!]+$/, '').trim();
    actions.push(
      makeAction({
        type: 'create_printer',
        title: 'Add New Printer',
        summary: 'Registers a new machine in the Printer Farm.',
        risk: 'low',
        href: '/printers',
        fields: [
          { label: 'Name', value: name },
          { label: 'Nozzle', value: '0.4mm' },
          { label: 'Status', value: 'AVAILABLE' },
        ],
        payload: { name, nozzleSize: 0.4, status: 'AVAILABLE' },
      })
    );
    return {
      reply: `Ready to register **${name}** in your Printer Farm. Click **Confirm & Apply** to add it.`,
      actions,
    };
  }

  // K. Mark Invoice Paid
  const invPaidMatch = raw.match(/(?:mark|set)\s+(?:invoice\s+)?(INV-[\w-]+)\s+(?:as\s+)?paid/i);
  if (invPaidMatch) {
    const code = invPaidMatch[1].toUpperCase();
    const inv = ctx.invoices.find((i) => i.invoiceNumber.toUpperCase() === code);
    if (inv) {
      actions.push(
        makeAction({
          type: 'mark_invoice_paid',
          title: `Mark Invoice Paid: ${inv.invoiceNumber}`,
          summary: `Sets ${inv.invoiceNumber} (${fmt(inv.grandTotal)}) to PAID and reconciles the order.`,
          risk: 'medium',
          href: '/finance',
          fields: [
            { label: 'Invoice', value: inv.invoiceNumber },
            { label: 'Customer', value: inv.customer?.name || '—' },
            { label: 'Amount', value: fmt(inv.grandTotal) },
          ],
          payload: { invoiceId: inv.id },
        })
      );
      return {
        reply: `Found **${inv.invoiceNumber}** (${fmt(inv.grandTotal)}). Confirm below to mark it as **PAID**.`,
        actions,
      };
    }
  }

  // L. Update Order Status
  const ordStatusMatch = raw.match(/(?:set|mark|update|change)\s+(?:order\s+)?(ORD-[\w-]+)\s+(?:status\s+)?(?:to|as)\s+(confirmed|in_production|in production|ready|dispatched|delivered|completed|cancelled)/i);
  if (ordStatusMatch) {
    const code = ordStatusMatch[1].toUpperCase();
    const status = ordStatusMatch[2].toUpperCase().replace(/\s+/g, '_');
    const ord = ctx.orders.find((o) => o.orderNumber.toUpperCase() === code);
    if (ord) {
      actions.push(
        makeAction({
          type: 'update_order_status',
          title: `Update Order: ${ord.orderNumber}`,
          summary: `Changes ${ord.orderNumber} status from ${ord.overallStatus} to ${status}.`,
          risk: status === 'CANCELLED' ? 'high' : 'low',
          href: `/orders/${ord.id}`,
          fields: [
            { label: 'Order', value: ord.orderNumber },
            { label: 'From → To', value: `${ord.overallStatus} → ${status}` },
          ],
          payload: { orderId: ord.id, overallStatus: status },
        })
      );
      return {
        reply: `Found **${ord.orderNumber}**. Click **Confirm & Apply** to change its status to **${status}**.`,
        actions,
      };
    }
  }

  // M. Update Spool Weight
  const spoolMatch = raw.match(/(?:update|set)\s+(?:spool\s+)?(SPL-[\w-]+)\s+(?:weight\s+)?(?:to\s+)?(\d+(?:\.\d+)?)\s*g?/i);
  if (spoolMatch) {
    const code = spoolMatch[1].toUpperCase();
    const weight = parseFloat(spoolMatch[2]);
    const sp = ctx.spools.find((s) => s.spoolCode.toUpperCase() === code);
    if (sp) {
      actions.push(
        makeAction({
          type: 'update_spool_weight',
          title: `Update Spool Weight: ${sp.spoolCode}`,
          summary: `Updates remaining weight from ${sp.currentWeightG}g to ${weight}g.`,
          risk: 'low',
          href: '/filament',
          fields: [
            { label: 'Spool', value: `${sp.spoolCode} (${sp.brand} ${sp.material})` },
            { label: 'Weight', value: `${sp.currentWeightG}g → ${weight}g` },
          ],
          payload: { spoolId: sp.id, currentWeightG: weight },
        })
      );
      return {
        reply: `Ready to update **${sp.spoolCode}** to **${weight}g**. Confirm below to apply.`,
        actions,
      };
    }
  }

  // N. Create Lead
  const leadMatch = raw.match(/(?:add|create|new)\s+(?:a\s+)?(?:crm\s+)?lead(?:\s+for|\s+named|\s*:)?\s+([a-zA-Z0-9 ._-]+)/i);
  if (leadMatch) {
    const name = leadMatch[1].replace(/\s+(with|budget|phone|email).*$/i, '').trim();
    const budgetMatch = raw.match(/budget\s*[₹$]?\s*(\d+(?:\.\d+)?)/i);
    const budget = budgetMatch ? parseFloat(budgetMatch[1]) : 0;
    actions.push(
      makeAction({
        type: 'create_lead',
        title: 'Create CRM Lead',
        summary: `Adds "${name}" to the CRM pipeline.`,
        risk: 'low',
        href: '/crm',
        fields: [
          { label: 'Name', value: name },
          { label: 'Est. Budget', value: budget > 0 ? fmt(budget) : '—' },
        ],
        payload: { name, budget, source: 'DIRECT' },
      })
    );
    return {
      reply: `I prepared a new CRM lead for **${name}**. Click **Confirm & Apply** to save it.`,
      actions,
    };
  }

  // O. Create Customer
  const custMatch = raw.match(/(?:add|create|new)\s+(?:a\s+)?customer(?:\s+named|\s+called|\s*:)?\s+([a-zA-Z0-9 ._-]+)/i);
  if (custMatch) {
    const name = custMatch[1].replace(/\s+(from|city|phone|email|gst).*$/i, '').trim();
    actions.push(
      makeAction({
        type: 'create_customer',
        title: 'Create Customer Record',
        summary: `Adds "${name}" to the Customers master list.`,
        risk: 'low',
        href: '/customers',
        fields: [{ label: 'Name', value: name }, { label: 'Type', value: 'B2B' }],
        payload: { name, customerType: 'B2B' },
      })
    );
    return {
      reply: `Ready to add customer **${name}**. Click **Confirm & Apply** below.`,
      actions,
    };
  }

  // ==============================================================
  // 2. DATA Q&A & BOS KNOWLEDGE
  // ==============================================================

  if (/(google\s*login|oauth|google\s*sign)/i.test(q)) {
    return {
      reply: `### How to enable Google Sign-In on Vercel\n\n1. Open **Google Cloud Console** → *APIs & Services* → *Credentials*.\n2. Create an **OAuth 2.0 Client ID** (*Web application*).\n3. Add **Authorized JavaScript origin**: \`https://printxo-studio-bos.vercel.app\`\n4. Add **Authorized redirect URI**: \`https://printxo-studio-bos.vercel.app/api/auth/google/callback\`\n5. In **Vercel → Project Settings → Environment Variables**, add:\n   - \`GOOGLE_CLIENT_ID\`\n   - \`GOOGLE_CLIENT_SECRET\`\n6. **Redeploy** the Vercel project.\n7. Make sure any teammate's Gmail is added inside [Team & Access](/access) with Google Sign-In enabled.`,
      actions: [],
    };
  }

  if (/(revenue|profit|margin|expense|finance|money|invoice|receivable|unpaid|overdue|cash)/i.test(q)) {
    const invLines = ctx.unpaidInvoices.slice(0, 6).map(
      (i) => `- **${i.invoiceNumber}** (${i.customer?.name || 'Customer'}) — ${fmt(i.balanceDue)} due · \`${i.status}\``
    );
    return {
      reply: `### Financial Snapshot\n- **Total Revenue (Issued/Paid):** ${fmt(ctx.summary.totalRevenue)}\n- **Total Expenses:** ${fmt(ctx.summary.totalExpenses)}\n- **Net Profit:** ${fmt(ctx.summary.netProfit)} (${ctx.summary.marginPct}% margin)\n- **Confirmed Collected:** ${fmt(ctx.summary.confirmedPaid)}\n- **Pending Receivables:** ${fmt(ctx.summary.receivables)}\n- **Quote Pipeline:** ${fmt(ctx.summary.pipelineVal)}\n\n${invLines.length ? `**Open / Overdue Invoices (${ctx.unpaidInvoices.length}):**\n${invLines.join('\n')}` : '✅ No unpaid or overdue invoices right now.'}\n\n*Tip: Say **"Mark invoice INV-XXXX paid"** or **"Add expense 1200 for PLA spool"** to update records right here.*`,
      actions: [],
    };
  }

  if (/(printer|farm|machine|print\s*job|queue|production)/i.test(q)) {
    const prLines = ctx.printers.map(
      (p) => `- **${p.name}** (\`${p.printerCode}\`) — **${p.status}** · ${p.nozzleSize}mm · ${p.totalPrintHours}h`
    );
    return {
      reply: `### Print Farm & Production\n- **Printers:** ${ctx.printers.length} total (${ctx.printers.filter((p) => p.status === 'PRINTING').length} printing, ${ctx.printers.filter((p) => p.status === 'AVAILABLE').length} available)\n- **Active / Queued Jobs:** ${ctx.activeJobs.length}\n- **Failed / Reprint Jobs:** ${ctx.failedJobs.length}\n\n${prLines.length ? prLines.join('\n') : 'No printers registered yet.'}\n\n*Tip: Say **"Set printer Bambu P1S to maintenance"** or **"Add printer Prusa MK4S"**.*`,
      actions: [],
    };
  }

  if (/(spool|filament|inventory|stock|low|reorder|material)/i.test(q)) {
    const spLines = ctx.lowSpools.map(
      (s) => `- **${s.spoolCode}** (${s.brand} ${s.material} ${s.color}) — **${s.currentWeightG}g** left (reorder: ${s.reorderLevelG}g)`
    );
    const invLines = ctx.lowInventory.map(
      (i) => `- **${i.itemName}** (\`${i.sku}\`) — **${i.quantity} ${i.unit}** left (reorder: ${i.reorderLevel})`
    );
    return {
      reply: `### Filament & Inventory Status\n- **Total Spools:** ${ctx.spools.length} (${ctx.lowSpools.length} low/empty)\n- **Inventory SKUs:** ${ctx.inventory.length} (${ctx.lowInventory.length} low/critical)\n\n${spLines.length ? `**Low Spools:**\n${spLines.join('\n')}` : '✅ No low filament spools.'}\n\n${invLines.length ? `**Low Consumables:**\n${invLines.join('\n')}` : '✅ No low workshop inventory items.'}\n\n*Tip: Say **"Update spool SPL-XXXX weight to 750g"**.*`,
      actions: [],
    };
  }

  if (/(qc|quality|tqm|defect|pareto|capa|complaint|fpy|scrap)/i.test(q)) {
    const defLines = ctx.defects.slice(0, 6).map(
      (d) => `- **${d.defectType}** (${d.severity}) — **${fmt(d.costImpact)}** ${d.description ? `· ${d.description}` : ''}`
    );
    return {
      reply: `### Quality & TQM Summary\n- **First Pass Yield (FPY):** ${ctx.summary.fpy === null ? 'N/A (0 inspections logged)' : `${ctx.summary.fpy}%`}\n- **Total Defects Logged:** ${ctx.defects.length}\n- **Recorded Scrap Cost:** ${fmt(ctx.summary.scrapCost)}\n- **Open Complaints:** ${ctx.openComplaints.length}\n- **Open CAPAs:** ${ctx.openCapas.length}\n\n${defLines.length ? `**Logged Defects:**\n${defLines.join('\n')}` : 'No defects logged yet.'}`,
      actions: [],
    };
  }

  if (/(order|quote|lead|customer|crm|sales)/i.test(q)) {
    const ordLines = ctx.orders.slice(0, 6).map(
      (o) => `- **${o.orderNumber}** (${o.customer?.name || 'Client'}) — ${fmt(o.totalAmount)} · \`${o.overallStatus}\` / Pay: \`${o.paymentStatus}\``
    );
    return {
      reply: `### Sales & Orders\n- **Orders:** ${ctx.orders.length}\n- **Open Quotes:** ${ctx.quotes.filter((x) => !['ACCEPTED', 'CONVERTED', 'REJECTED', 'EXPIRED'].includes(x.status)).length} (${fmt(ctx.summary.pipelineVal)} pipeline)\n- **Customers:** ${ctx.customers.length}\n- **CRM Leads:** ${ctx.leads.length}\n\n${ordLines.length ? `**Recent Orders:**\n${ordLines.join('\n')}` : 'No orders booked yet.'}\n\n*Tip: Say **"Add lead Rahul Sharma budget 25000"** or **"Update order ORD-XXXX to ready"**.*`,
      actions: [],
    };
  }

  if (/(task|alert|notification|todo|reminder)/i.test(q)) {
    const tLines = ctx.openTasks.slice(0, 8).map(
      (t) => `- **${t.title}** (\`${t.priority}\`) · ${t.dueDate ? new Date(t.dueDate).toLocaleDateString('en-IN') : 'No due date'}`
    );
    const aLines = ctx.notifications.slice(0, 6).map(
      (n) => `- **${n.title}** — ${n.message}`
    );
    return {
      reply: `### Tasks & Live Alerts\n**Open Tasks (${ctx.openTasks.length}):**\n${tLines.length ? tLines.join('\n') : '✅ All tasks complete.'}\n\n**Unread Alerts (${ctx.notifications.length}):**\n${aLines.length ? aLines.join('\n') : '✅ No unread alerts.'}\n\n*Tip: Say **"Add a high priority task to lubricate X1C rods tomorrow"** or **"Mark all alerts read"**.*`,
      actions: [],
    };
  }

  if (/(section|module|help|what can you do|how to use|feature)/i.test(q)) {
    return {
      reply: `### I'm LAYERS AI — Your Interactive BOS Assistant\nYou can **ask me about any live data** or **ask me to make real changes** across the BOS:\n\n**Ask Questions**\n- *"Give me a studio summary"*\n- *"Show unpaid invoices and profit margin"*\n- *"Which printers are running or offline?"*\n- *"Any low filament spools or inventory?"*\n- *"Explain my Defect Pareto & FPY"*\n- *"How do I set up Google login?"*\n\n**Make Real Changes (with Confirmation Card)**\n- *"Add a high priority task to check nozzle tomorrow"*\n- *"Add expense 1800 for Polymaker PLA spool"*\n- *"Set printer Bambu P1S to maintenance"*\n- *"Mark invoice INV-2026-0041 paid"*\n- *"Update order ORD-2026-0001 to dispatched"*\n- *"Disable GST"* / *"Set GST rate to 18%"*\n- *"Mark all alerts read"*\n- *"Clear all dummy data"*\n\n*Link an OpenAI key from the **Key** icon in the top bar for free-form LLM reasoning & tool-calling across your entire studio.*`,
      actions: [],
    };
  }

  // Default: Complete live studio briefing
  return {
    reply: `### Live Studio Snapshot — ${ctx.settings.companyName}\n| Metric | Value |\n|---|---|\n| Revenue | **${fmt(ctx.summary.totalRevenue)}** |\n| Expenses | **${fmt(ctx.summary.totalExpenses)}** |\n| Net Profit | **${fmt(ctx.summary.netProfit)}** (${ctx.summary.marginPct}%) |\n| Pending Receivables | **${fmt(ctx.summary.receivables)}** |\n| Orders | **${ctx.orders.length}** |\n| Printers | **${ctx.printers.length}** (${ctx.activeJobs.length} active jobs) |\n| Low Spools / Stock | **${ctx.lowSpools.length}** / **${ctx.lowInventory.length}** |\n| FPY (QC) | **${ctx.summary.fpy === null ? 'N/A' : `${ctx.summary.fpy}%`}** |\n| Unread Alerts | **${ctx.notifications.length}** |\n| GST Mode | **${ctx.settings.gstEnabled ? `ON (${ctx.settings.defaultGstRate}%)` : 'OFF (Non-GST)'}** |\n\nAsk me anything about your data, or tell me a change to make (for example: *"Add a task to calibrate X1C tomorrow"* or *"Add expense 950 for packaging"*).`,
    actions: [],
  };
}

const SYSTEM_INSTRUCTIONS = `You are LAYERS AI, the interactive assistant embedded inside LAYERS 3D BOS (3D Printing ERP/MES/TQM).
You have LIVE studio database context provided below. Always cite exact real numbers and IDs from the context. Never invent data.
When the user asks you to MAKE A CHANGE in the BOS, propose one or more structured actions from the allowed action types.

RESPOND WITH STRICT VALID JSON ONLY (no markdown code fence wrapper):
{
  "reply": "Clear, concise markdown response for the user.",
  "actions": [
    {
      "type": "create_task | complete_task | create_lead | create_customer | create_expense | create_printer | update_printer_status | delete_printer | create_spool | update_spool_weight | adjust_inventory | update_order_status | mark_invoice_paid | mark_all_notifications_read | update_settings | create_qc_inspection | clear_all_data",
      "title": "Short action title",
      "summary": "One-sentence summary of what changes",
      "risk": "low | medium | high",
      "href": "/tasks",
      "fields": [{"label": "Field", "value": "Value"}],
      "payload": {}
    }
  ]
}

Payload schemas:
- create_task: { title, priority ("LOW"|"MEDIUM"|"HIGH"|"URGENT"), dueDate (ISO optional), description? }
- complete_task: { taskId } (use exact id from openTasks)
- create_lead: { name, company?, phone?, email?, requirement?, budget?, source? }
- create_customer: { name, company?, phone?, email?, gstin?, city?, customerType? }
- create_expense: { amount, category ("FILAMENT"|"MACHINE"|"ELECTRICITY"|"MAINTENANCE"|"PACKAGING"|"SHIPPING"|"MARKETING"|"OTHER"), description, paymentMethod? }
- create_printer: { name, model?, manufacturer?, location?, nozzleSize?, status? }
- update_printer_status: { printerId, status ("AVAILABLE"|"PRINTING"|"MAINTENANCE"|"CALIBRATION"|"OFFLINE"|"ERROR") }
- delete_printer: { printerId, force: true }
- create_spool: { brand, material, color, initialWeightG, spoolCost?, storageLocation? }
- update_spool_weight: { spoolId, currentWeightG }
- adjust_inventory: { sku?, itemName?, delta }
- update_order_status: { orderId, overallStatus }
- mark_invoice_paid: { invoiceId }
- mark_all_notifications_read: {}
- update_settings: { gstEnabled?, defaultGstRate?, electricityRatePerKwh?, laborRatePerHour?, defaultMarginPercent?, companyName? }
- create_qc_inspection: { specification, result ("PASSED"|"FAILED"|"REWORK_REQUIRED"), defectType?, costImpact?, notes? }
- clear_all_data: { confirm: "CLEAR ALL DATA" }`;

function extractJsonBlock(text: string): { reply?: string; actions?: any[] } | null {
  try {
    return JSON.parse(text);
  } catch {}
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawMessages: Array<{ role: string; content: string }> = Array.isArray(body.messages)
      ? body.messages
      : body.prompt
      ? [{ role: 'user', content: String(body.prompt) }]
      : [];

    const messages = rawMessages
      .filter((m) => m && typeof m.content === 'string' && m.content.trim())
      .slice(-16)
      .map((m) => ({
        role: m.role === 'assistant' ? ('assistant' as const) : ('user' as const),
        content: m.content.trim(),
      }));

    if (messages.length === 0) {
      return NextResponse.json({ success: false, error: 'Please enter a message.' }, { status: 400 });
    }

    const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
    const ctx = await buildLiveContext();
    const snapshot = buildCompactPromptSnapshot(ctx);

    // Check configured OpenAI or Gemini keys
    const aiRows = await db.setting.findMany({
      where: { key: { in: ['ai_openai_api_key', 'ai_openai_model', 'ai_openai_enabled'] } },
    });
    const aiMap: Record<string, string> = {};
    aiRows.forEach((r) => {
      aiMap[r.key] = r.value;
    });

    const openAiKey =
      (aiMap.ai_openai_enabled !== 'false' ? aiMap.ai_openai_api_key : '') ||
      process.env.OPENAI_API_KEY?.trim() ||
      '';
    const openAiModel = aiMap.ai_openai_model || 'gpt-4o-mini';

    // 1. Try Linked OpenAI
    if (openAiKey && aiMap.ai_openai_enabled !== 'false') {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 18000);
        const oaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openAiKey}`,
          },
          signal: controller.signal,
          body: JSON.stringify({
            model: openAiModel,
            temperature: 0.25,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content: `${SYSTEM_INSTRUCTIONS}\n\nLIVE_BOS_DATA:\n${JSON.stringify(snapshot)}`,
              },
              ...messages,
            ],
          }),
        });
        clearTimeout(timer);

        if (oaiRes.ok) {
          const json = await oaiRes.json();
          const content = json?.choices?.[0]?.message?.content || '';
          const parsed = extractJsonBlock(content);
          if (parsed && typeof parsed.reply === 'string') {
            const safeActions: AiActionProposal[] = Array.isArray(parsed.actions)
              ? parsed.actions.filter((a) => a && a.type && a.title).map((a) => makeAction({
                  type: a.type,
                  title: String(a.title),
                  summary: String(a.summary || ''),
                  risk: a.risk === 'high' ? 'high' : a.risk === 'medium' ? 'medium' : 'low',
                  href: typeof a.href === 'string' && a.href.startsWith('/') ? a.href : '/',
                  fields: Array.isArray(a.fields) ? a.fields : [],
                  payload: a.payload && typeof a.payload === 'object' ? a.payload : {},
                }))
              : [];
            return NextResponse.json({
              success: true,
              engine: 'openai-linked',
              model: openAiModel,
              reply: parsed.reply,
              actions: safeActions,
              timestamp: new Date().toISOString(),
            });
          }
        }
      } catch (err) {
        console.warn('OpenAI chat fallback triggered:', err);
      }
    }

    // 2. Try Gemini if configured
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (geminiKey) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 14000);
        const convoText = messages.map((m) => `${m.role.toUpperCase()}: ${m.content}`).join('\n');
        const gemRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: `${SYSTEM_INSTRUCTIONS}\n\nLIVE_BOS_DATA:\n${JSON.stringify(snapshot)}\n\nCONVERSATION:\n${convoText}`,
                    },
                  ],
                },
              ],
              generationConfig: { temperature: 0.25, maxOutputTokens: 900 },
            }),
          }
        );
        clearTimeout(timer);

        if (gemRes.ok) {
          const json = await gemRes.json();
          const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
          const parsed = extractJsonBlock(text);
          if (parsed && typeof parsed.reply === 'string') {
            const safeActions: AiActionProposal[] = Array.isArray(parsed.actions)
              ? parsed.actions.filter((a) => a && a.type && a.title).map((a) => makeAction({
                  type: a.type,
                  title: String(a.title),
                  summary: String(a.summary || ''),
                  risk: a.risk === 'high' ? 'high' : a.risk === 'medium' ? 'medium' : 'low',
                  href: typeof a.href === 'string' && a.href.startsWith('/') ? a.href : '/',
                  fields: Array.isArray(a.fields) ? a.fields : [],
                  payload: a.payload && typeof a.payload === 'object' ? a.payload : {},
                }))
              : [];
            return NextResponse.json({
              success: true,
              engine: 'gemini-free',
              model: 'gemini-2.0-flash',
              reply: parsed.reply,
              actions: safeActions,
              timestamp: new Date().toISOString(),
            });
          }
        }
      } catch (err) {
        console.warn('Gemini chat fallback triggered:', err);
      }
    }

    // 3. Built-in Smart BOS Chat + Natural-Language Action Engine (zero key required)
    const localResult = runSmartLocalChat(lastUserMessage, ctx);
    return NextResponse.json({
      success: true,
      engine: 'bos-engine',
      model: 'Studio Live AI',
      reply: localResult.reply,
      actions: localResult.actions,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('AI Chat error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'AI chat failed.' },
      { status: 500 }
    );
  }
}
