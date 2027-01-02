import { db, withDbRetry, cachedServerRead } from '@/lib/db';
import { getSystemSettings } from '@/lib/settings';
import { syncOperationalNotifications } from '@/lib/notifications';
import {
  calculateProfit,
  calculateMargin,
  calculateFailureRate,
  calculateFirstPassYield,
} from '@/lib/calculations';

export interface DashboardPayload {
  timestamp: string;
  dbError: string | null;
  currency: string;
  currencySymbol: string;
  kpis: {
    totalRevenue: number;
    totalExpenses: number;
    estimatedGrossProfit: number;
    grossMargin: number;
    totalOrders: number;
    averageOrderValue: number;
    pendingPayments: number;
    paidAmount: number;
    pipelineValue: number;
    activeJobs: number;
    completedJobs: number;
    failedJobs: number;
    totalJobCount: number;
    failureRate: number;
    firstPassYield: number;
    lowStockSpools: number;
    totalFilamentWeightKg: string;
    onlinePrinters: number;
    availablePrinters: number;
    printingPrinters: number;
    availabilityPct: number;
    unreadAlertsCount: number;
  };
  monthlyData: Array<{
    month: string;
    sortKey: number;
    revenue: number;
    expenses: number;
    balance: number;
    ordersCount: number;
  }>;
  orderBreakdown: Array<{ name: string; value: number; color: string }>;
  commercialBreakdown: Array<{ name: string; value: number; color: string }>;
  jobBreakdown: Array<{ name: string; value: number; color: string }>;
  printers: any[];
  recentOrders: any[];
  displayJobs: any[];
  tasks: any[];
  notifications: any[];
}

export async function getDashboardData(): Promise<DashboardPayload> {
  let allOrders: any[] = [];
  let printers: any[] = [];
  let printJobs: any[] = [];
  let filamentSpools: any[] = [];
  let qcInspections: any[] = [];
  let invoices: any[] = [];
  let expenses: any[] = [];
  let quotes: any[] = [];
  let payments: any[] = [];
  let tasks: any[] = [];
  let notifications: any[] = [];
  let unreadAlertsCount = 0;
  let dbError: string | null = null;
  let currency = 'INR';
  let currencySymbol = '₹';

  try {
    // Sync alerts non-blocking so dashboard response never stalls behind 10 extra queries
    void syncOperationalNotifications(false).catch(() => {});

    const results = await cachedServerRead('bos:dashboard:queries:v1', 8_000, () =>
      withDbRetry(() =>
        Promise.all([
          db.order.findMany({
            select: {
              id: true,
              orderNumber: true,
              orderDate: true,
              dueDate: true,
              totalAmount: true,
              paymentStatus: true,
              overallStatus: true,
              customer: { select: { name: true } },
            },
            orderBy: { orderDate: 'desc' },
          }),
          db.printer.findMany({
            select: {
              id: true,
              printerCode: true,
              name: true,
              status: true,
              nozzleSize: true,
              location: true,
              totalPrintHours: true,
              successfulJobs: true,
            },
            orderBy: { printerCode: 'asc' },
          }),
          db.printJob.findMany({
            select: {
              id: true,
              jobCode: true,
              status: true,
              startedAt: true,
              estimatedTimeHours: true,
              createdAt: true,
              printer: { select: { name: true } },
              product: { select: { name: true } },
              order: { select: { orderNumber: true } },
            },
            orderBy: { createdAt: 'desc' },
          }),
          db.filamentSpool.findMany({
            select: {
              id: true,
              status: true,
              currentWeightG: true,
              reorderLevelG: true,
            },
          }),
          db.qualityInspection.findMany({
            select: { result: true },
          }),
          db.invoice.findMany({
            select: {
              status: true,
              grandTotal: true,
              amountPaid: true,
              balanceDue: true,
              invoiceDate: true,
            },
            orderBy: { invoiceDate: 'asc' },
          }),
          db.expense.findMany({
            select: {
              amount: true,
              expenseDate: true,
            },
            orderBy: { expenseDate: 'asc' },
          }),
          db.quote.findMany({
            select: {
              status: true,
              grandTotal: true,
            },
          }),
          db.payment.findMany({
            select: {
              status: true,
              amount: true,
            },
          }),
          db.task.findMany({
            where: { status: { not: 'DONE' } },
            select: {
              id: true,
              title: true,
              status: true,
              priority: true,
              dueDate: true,
            },
            orderBy: { dueDate: 'asc' },
            take: 6,
          }),
          db.notification.findMany({
            where: { isRead: false },
            orderBy: { createdAt: 'desc' },
            take: 8,
          }),
          db.notification.count({
            where: { isRead: false },
          }),
          getSystemSettings(),
        ])
      )
    );

    allOrders = results[0];
    printers = results[1];
    printJobs = results[2];
    filamentSpools = results[3];
    qcInspections = results[4];
    invoices = results[5];
    expenses = results[6];
    quotes = results[7];
    payments = results[8];
    tasks = results[9];
    notifications = results[10];
    unreadAlertsCount = results[11];
    currency = results[12].defaultCurrency || 'INR';
    currencySymbol = results[12].currencySymbol || '₹';
  } catch (err: any) {
    console.error('Database query error on Dashboard:', err);
    dbError = err?.message || 'Database connection error';
  }

  const totalOrders = allOrders.length;
  const activeOrdersForAov = allOrders.filter((o) => o.overallStatus !== 'CANCELLED');

  // Exclude DRAFT and CANCELLED from invoiced revenue
  const activeInvoices = invoices.filter(
    (inv) => inv.status !== 'CANCELLED' && inv.status !== 'DRAFT'
  );
  const totalRevenue = activeInvoices.reduce((sum, inv) => sum + (inv.grandTotal || 0), 0);
  const totalExpenses = expenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);
  const estimatedGrossProfit = calculateProfit(totalRevenue, totalExpenses);
  const grossMargin = calculateMargin(estimatedGrossProfit, totalRevenue);
  const averageOrderValue =
    activeOrdersForAov.length > 0
      ? Math.round(
          activeOrdersForAov.reduce((sum, o) => sum + (o.totalAmount || 0), 0) /
            activeOrdersForAov.length
        )
      : 0;

  // Include OVERDUE in pending receivables!
  const pendingPayments = activeInvoices
    .filter((inv) => ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'].includes(inv.status))
    .reduce((sum, inv) => sum + Math.max(0, inv.balanceDue || 0), 0);

  // Sum confirmed payments cleanly without fake fallback inflation
  const confirmedPaymentsTotal = payments
    .filter((p) => p.status === 'CONFIRMED')
    .reduce((sum, p) => sum + (p.amount || 0), 0);
  const paidFromInvoices = activeInvoices.reduce((sum, inv) => sum + (inv.amountPaid || 0), 0);
  const paidAmount = Math.max(confirmedPaymentsTotal, paidFromInvoices);

  const pipelineValue = quotes
    .filter((q) => ['DRAFT', 'SENT', 'VIEWED', 'NEGOTIATION'].includes(q.status))
    .reduce((sum, q) => sum + (q.grandTotal || 0), 0);

  // Production & Quality Calculations from real data
  const activeJobsList = printJobs.filter((j) =>
    ['PRINTING', 'SCHEDULED', 'QUEUED', 'PAUSED'].includes(j.status)
  );
  const activeJobs = activeJobsList.length;
  const completedJobs = printJobs.filter((j) => j.status === 'COMPLETED').length;
  const failedJobs = printJobs.filter((j) => ['FAILED', 'REPRINT'].includes(j.status)).length;
  const totalJobCount = printJobs.length;
  const failureRate = calculateFailureRate(failedJobs, totalJobCount);

  const passedQC = qcInspections.filter((q) => q.result === 'PASSED').length;
  const totalQC = qcInspections.length;
  const firstPassYield = calculateFirstPassYield(passedQC, totalQC);

  const lowStockSpools = filamentSpools.filter(
    (s) =>
      s.status !== 'ARCHIVED' &&
      (s.status === 'LOW' || s.status === 'EMPTY' || s.currentWeightG <= s.reorderLevelG)
  ).length;

  const totalFilamentWeightKg = (
    filamentSpools.reduce((sum, s) => sum + Math.max(0, s.currentWeightG || 0), 0) / 1000
  ).toFixed(1);

  const onlinePrinters = printers.filter((p) => p.status !== 'OFFLINE' && p.status !== 'ERROR').length;
  const availablePrinters = printers.filter((p) => p.status === 'AVAILABLE').length;
  const printingPrinters = printers.filter((p) => p.status === 'PRINTING').length;
  const availabilityPct = printers.length > 0 ? Math.round((onlinePrinters / printers.length) * 100) : 0;

  // Build Real Chronologically Sorted Monthly Analytics Series (full history for period filter!)
  const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit' });
  const monthlyMap = new Map<
    string,
    { month: string; sortKey: number; revenue: number; expenses: number; balance: number; ordersCount: number }
  >();

  const ensureMonth = (dateVal: Date | string) => {
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) {
      const now = new Date();
      const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      if (!monthlyMap.has(key)) {
        monthlyMap.set(key, {
          month: monthFmt.format(now),
          sortKey: now.getFullYear() * 100 + now.getMonth(),
          revenue: 0,
          expenses: 0,
          balance: 0,
          ordersCount: 0,
        });
      }
      return monthlyMap.get(key)!;
    }
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (!monthlyMap.has(key)) {
      monthlyMap.set(key, {
        month: monthFmt.format(d),
        sortKey: d.getFullYear() * 100 + d.getMonth(),
        revenue: 0,
        expenses: 0,
        balance: 0,
        ordersCount: 0,
      });
    }
    return monthlyMap.get(key)!;
  };

  activeInvoices.forEach((inv) => {
    const entry = ensureMonth(inv.invoiceDate);
    entry.revenue += inv.grandTotal || 0;
  });

  expenses.forEach((exp) => {
    const entry = ensureMonth(exp.expenseDate);
    entry.expenses += exp.amount || 0;
  });

  allOrders.forEach((ord) => {
    const entry = ensureMonth(ord.orderDate);
    entry.ordersCount += 1;
  });

  monthlyMap.forEach((pt) => {
    pt.balance = pt.revenue - pt.expenses;
  });

  const monthlyData =
    monthlyMap.size > 0
      ? Array.from(monthlyMap.values()).sort((a, b) => a.sortKey - b.sortKey)
      : [
          {
            month: monthFmt.format(new Date()),
            sortKey: new Date().getFullYear() * 100 + new Date().getMonth(),
            revenue: totalRevenue,
            expenses: totalExpenses,
            balance: estimatedGrossProfit,
            ordersCount: totalOrders,
          },
        ];

  // Order Status Breakdown
  const completedOrdersCount = allOrders.filter((o) =>
    ['COMPLETED', 'DELIVERED'].includes(o.overallStatus)
  ).length;
  const inProdOrdersCount = allOrders.filter((o) =>
    ['IN_PRODUCTION', 'READY', 'DISPATCHED'].includes(o.overallStatus)
  ).length;
  const confirmedOrdersCount = allOrders.filter((o) =>
    ['CONFIRMED', 'DRAFT'].includes(o.overallStatus)
  ).length;
  const cancelledOrdersCount = allOrders.filter((o) => o.overallStatus === 'CANCELLED').length;

  const orderBreakdown = [
    { name: 'Confirmed / Draft', value: confirmedOrdersCount, color: '#2563EB' },
    { name: 'In Production / Ready', value: inProdOrdersCount, color: '#DC143C' },
    { name: 'Completed / Delivered', value: completedOrdersCount, color: '#059669' },
    { name: 'Cancelled', value: cancelledOrdersCount, color: '#9CA3AF' },
  ];

  // Commercial Breakdown (Invoice Payment Status)
  const paidInvCount = activeInvoices.filter((i) => i.status === 'PAID').length;
  const partialInvCount = activeInvoices.filter((i) => i.status === 'PARTIALLY_PAID').length;
  const issuedInvCount = activeInvoices.filter((i) => i.status === 'ISSUED').length;
  const overdueInvCount = activeInvoices.filter((i) => i.status === 'OVERDUE').length;
  const commercialBreakdown = [
    { name: 'Paid Invoices', value: paidInvCount, color: '#059669' },
    { name: 'Partially Paid', value: partialInvCount, color: '#2563EB' },
    { name: 'Issued / Pending', value: issuedInvCount, color: '#D97706' },
    { name: 'Overdue', value: overdueInvCount, color: '#DC143C' },
  ];

  // Production Job Outcome Breakdown
  const jobBreakdown = [
    { name: 'Completed', value: completedJobs, color: '#059669' },
    { name: 'Active / Queued', value: activeJobs, color: '#2563EB' },
    { name: 'Failed / Reprint', value: failedJobs, color: '#DC143C' },
  ];

  // Compute REAL elapsed progress for active print jobs
  const nowMs = Date.now();
  const displayJobs = (activeJobsList.length > 0 ? activeJobsList : printJobs)
    .slice(0, 6)
    .map((j) => {
      let progressPct = 0;
      if (j.status === 'COMPLETED') {
        progressPct = 100;
      } else if (j.status === 'PRINTING' && j.startedAt) {
        const elapsedHours = Math.max(0, (nowMs - new Date(j.startedAt).getTime()) / (1000 * 60 * 60));
        const totalEst = j.estimatedTimeHours > 0 ? j.estimatedTimeHours : 4;
        progressPct = Math.min(99, Math.max(5, Math.round((elapsedHours / totalEst) * 100)));
      } else if (j.status === 'PRINTING') {
        progressPct = 15;
      } else if (j.status === 'PAUSED') {
        if (j.startedAt) {
          const elapsedHours = Math.max(0, (nowMs - new Date(j.startedAt).getTime()) / (1000 * 60 * 60));
          const totalEst = j.estimatedTimeHours > 0 ? j.estimatedTimeHours : 4;
          progressPct = Math.min(95, Math.max(10, Math.round((elapsedHours / totalEst) * 100)));
        } else {
          progressPct = 30;
        }
      } else if (j.status === 'SCHEDULED') {
        progressPct = 20;
      } else if (j.status === 'QUEUED') {
        progressPct = 8;
      }
      return {
        ...j,
        progressPct,
      };
    });

  return {
    timestamp: new Date().toISOString(),
    dbError,
    currency,
    currencySymbol,
    kpis: {
      totalRevenue,
      totalExpenses,
      estimatedGrossProfit,
      grossMargin,
      totalOrders,
      averageOrderValue,
      pendingPayments,
      paidAmount,
      pipelineValue,
      activeJobs,
      completedJobs,
      failedJobs,
      totalJobCount,
      failureRate,
      firstPassYield,
      lowStockSpools,
      totalFilamentWeightKg,
      onlinePrinters,
      availablePrinters,
      printingPrinters,
      availabilityPct,
      unreadAlertsCount,
    },
    monthlyData,
    orderBreakdown,
    commercialBreakdown,
    jobBreakdown,
    printers,
    recentOrders: allOrders.slice(0, 6),
    displayJobs,
    tasks,
    notifications,
  };
}
