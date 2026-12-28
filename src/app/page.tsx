import React from 'react';
import Link from 'next/link';
import { db } from '@/lib/db';
import { KPICard } from '@/components/ui/KPICard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  DashboardAnalytics,
  MonthlyPoint,
  BreakdownSlice,
} from '@/components/dashboard/DashboardAnalytics';
import { AlertsStack } from '@/components/dashboard/AlertsStack';
import { DashboardOpsSections } from '@/components/dashboard/DashboardOpsSections';
import {
  TrendingUp,
  DollarSign,
  ShoppingBag,
  Cpu,
  ShieldCheck,
  Disc,
  AlertTriangle,
  ChevronRight,
  Layers,
} from 'lucide-react';
import {
  calculateProfit,
  calculateMargin,
  calculateFailureRate,
  calculateFirstPassYield,
  formatCurrency,
} from '@/lib/calculations';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  let totalOrders = 0;
  let allOrders: any[] = [];
  let recentOrders: any[] = [];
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
  let dbError: string | null = null;

  try {
    const results = await Promise.all([
      db.order.count(),
      db.order.findMany({
        include: { customer: true },
        orderBy: { orderDate: 'desc' },
      }),
      db.printer.findMany({
        orderBy: { printerCode: 'asc' },
      }),
      db.printJob.findMany({
        include: { printer: true, product: true, order: true },
        orderBy: { createdAt: 'desc' },
      }),
      db.filamentSpool.findMany(),
      db.qualityInspection.findMany(),
      db.invoice.findMany({
        orderBy: { invoiceDate: 'asc' },
      }),
      db.expense.findMany({
        orderBy: { expenseDate: 'asc' },
      }),
      db.quote.findMany(),
      db.payment.findMany(),
      db.task.findMany({
        where: { status: { not: 'DONE' } },
        orderBy: { dueDate: 'asc' },
        take: 5,
      }),
      db.notification.findMany({
        where: { isRead: false },
        take: 4,
      }),
    ]);

    totalOrders = results[0];
    allOrders = results[1];
    recentOrders = allOrders.slice(0, 6);
    printers = results[2];
    printJobs = results[3];
    filamentSpools = results[4];
    qcInspections = results[5];
    invoices = results[6];
    expenses = results[7];
    quotes = results[8];
    payments = results[9];
    tasks = results[10];
    notifications = results[11];
  } catch (err: any) {
    console.error('Database query error on Dashboard:', err);
    dbError = err?.message || 'Database connection error';
  }

  // Commercial Calculations from real data
  const activeInvoices = invoices.filter((inv) => inv.status !== 'CANCELLED');
  const totalRevenue = activeInvoices.reduce((sum, inv) => sum + inv.grandTotal, 0);
  const totalExpenses = expenses.reduce((sum, exp) => sum + exp.amount, 0);
  const estimatedGrossProfit = calculateProfit(totalRevenue, totalExpenses);
  const grossMargin = calculateMargin(estimatedGrossProfit, totalRevenue);
  const averageOrderValue = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

  const pendingPayments = invoices
    .filter((inv) => inv.status === 'ISSUED' || inv.status === 'PARTIALLY_PAID')
    .reduce((sum, inv) => sum + inv.balanceDue, 0);

  const paidAmount = payments
    .filter((p) => p.status === 'CONFIRMED')
    .reduce((sum, p) => sum + p.amount, 0) || Math.max(0, totalRevenue - pendingPayments);

  const pipelineValue = quotes
    .filter((q) => ['DRAFT', 'SENT', 'VIEWED', 'NEGOTIATION'].includes(q.status))
    .reduce((sum, q) => sum + q.grandTotal, 0);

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
    (s) => s.status === 'LOW' || s.currentWeightG <= s.reorderLevelG
  ).length;

  const totalFilamentWeightKg = (
    filamentSpools.reduce((sum, s) => sum + s.currentWeightG, 0) / 1000
  ).toFixed(1);

  const onlinePrinters = printers.filter((p) => p.status !== 'OFFLINE' && p.status !== 'ERROR').length;
  const availablePrinters = printers.filter((p) => p.status === 'AVAILABLE').length;
  const printingPrinters = printers.filter((p) => p.status === 'PRINTING').length;
  const availabilityPct = printers.length > 0 ? Math.round((onlinePrinters / printers.length) * 100) : 0;

  // Build Real Monthly Analytics Series
  const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit' });
  const monthlyMap = new Map<string, MonthlyPoint>();

  const ensureMonth = (dateVal: Date | string) => {
    const label = monthFmt.format(new Date(dateVal));
    if (!monthlyMap.has(label)) {
      monthlyMap.set(label, { month: label, revenue: 0, expenses: 0, balance: 0, ordersCount: 0 });
    }
    return monthlyMap.get(label)!;
  };

  activeInvoices.forEach((inv) => {
    const entry = ensureMonth(inv.invoiceDate);
    entry.revenue += inv.grandTotal;
  });

  expenses.forEach((exp) => {
    const entry = ensureMonth(exp.expenseDate);
    entry.expenses += exp.amount;
  });

  allOrders.forEach((ord) => {
    const entry = ensureMonth(ord.orderDate);
    entry.ordersCount += 1;
  });

  monthlyMap.forEach((pt) => {
    pt.balance = pt.revenue - pt.expenses;
  });

  const monthlyData: MonthlyPoint[] =
    monthlyMap.size > 0
      ? Array.from(monthlyMap.values()).slice(-6)
      : [
          {
            month: monthFmt.format(new Date()),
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

  const orderBreakdown: BreakdownSlice[] = [
    { name: 'Confirmed / Draft', value: confirmedOrdersCount, color: '#2563EB' },
    { name: 'In Production / Ready', value: inProdOrdersCount, color: '#DC143C' },
    { name: 'Completed / Delivered', value: completedOrdersCount, color: '#059669' },
    { name: 'Cancelled', value: cancelledOrdersCount, color: '#9CA3AF' },
  ];

  // Production Job Outcome Breakdown
  const jobBreakdown: BreakdownSlice[] = [
    { name: 'Completed', value: completedJobs, color: '#059669' },
    { name: 'Active / Queued', value: activeJobs, color: '#2563EB' },
    { name: 'Failed / Reprint', value: failedJobs, color: '#DC143C' },
  ];

  // Production Queue Preview
  const displayJobs = (activeJobsList.length > 0 ? activeJobsList : printJobs).slice(0, 5);

  return (
    <div>
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Layers size={23} color="var(--accent-red)" /> Executive Command Dashboard
          </h1>
          <p className="page-subtitle">
            LAYERS 3D Additive Operations &bull; Real-time Shop Floor &amp; Business Intelligence
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="badge badge-success" style={{ padding: '7px 14px', fontSize: 12 }}>
            ● Farm Online: {onlinePrinters}/{printers.length} Printers
          </div>
          <Link href="/command-center" className="btn btn-secondary btn-sm">
            Daily Command Center <ChevronRight size={14} />
          </Link>
        </div>
      </div>

      {dbError && (
        <div
          className="card"
          style={{
            marginBottom: 24,
            padding: '16px 20px',
            backgroundColor: 'var(--status-danger-bg)',
            borderColor: 'var(--status-danger-border)',
            display: 'flex',
            alignItems: 'center',
            gap: 16,
          }}
        >
          <AlertTriangle style={{ color: 'var(--status-danger)', flexShrink: 0 }} size={24} />
          <div>
            <div style={{ fontWeight: 600, color: 'var(--status-danger)', fontSize: 14 }}>
              Database Connection Notice
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
              Your application is live, but cannot reach the database yet. Verify your <code>DATABASE_URL</code> configuration.
            </div>
          </div>
        </div>
      )}

      {/* CASCADE-STYLE FLOW SANKEY, FILTERS & OPERATIONS PULSE */}
      <DashboardAnalytics
        monthlyData={monthlyData}
        orderBreakdown={orderBreakdown}
        jobBreakdown={jobBreakdown}
        printers={printers.map((p) => ({
          id: p.id,
          name: p.name,
          status: p.status,
          nozzleSize: p.nozzleSize,
          totalPrintHours: p.totalPrintHours,
          successfulJobs: p.successfulJobs,
        }))}
        flow={{
          totalRevenue,
          pipelineValue,
          paidAmount,
          pendingReceivables: pendingPayments,
          totalExpenses,
          grossProfit: estimatedGrossProfit,
          grossMarginPct: grossMargin,
          totalOrders,
          completedOrders: completedOrdersCount,
          activeOrders: confirmedOrdersCount + inProdOrdersCount,
          totalJobs: totalJobCount,
          completedJobs,
          activeJobs,
          failedJobs,
        }}
      />

      {/* A. COMMERCIAL & REVENUE OVERVIEW */}
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            fontSize: 11.5,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            color: 'var(--text-muted)',
            marginBottom: 10,
          }}
        >
          Commercial &amp; Revenue Overview
        </div>
        <div className="kpi-grid">
          <KPICard
            label="Total Revenue"
            value={formatCurrency(totalRevenue)}
            subtext="From active invoices"
            icon={DollarSign}
            accentColor="var(--status-success)"
          />
          <KPICard
            label="Gross Profit"
            value={formatCurrency(estimatedGrossProfit)}
            subtext={`${grossMargin}% Gross Margin`}
            icon={TrendingUp}
            accentColor="var(--status-info)"
          />
          <KPICard
            label="Total Orders"
            value={totalOrders}
            subtext={`Avg Order: ${formatCurrency(averageOrderValue)}`}
            icon={ShoppingBag}
            accentColor="var(--accent-red)"
          />
          <KPICard
            label="Pending Receivables"
            value={formatCurrency(pendingPayments)}
            subtext="Awaiting client payment"
            icon={DollarSign}
            accentColor="var(--status-warning)"
          />
        </div>
      </div>

      {/* B. PRODUCTION & QUALITY PERFORMANCE */}
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            fontSize: 11.5,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            color: 'var(--text-muted)',
            marginBottom: 10,
          }}
        >
          Production &amp; Quality Performance
        </div>
        <div className="kpi-grid">
          <KPICard
            label="Active Print Jobs"
            value={activeJobs}
            subtext={`${completedJobs} Completed / ${failedJobs} Failed`}
            icon={Cpu}
            accentColor="var(--status-purple)"
          />
          <KPICard
            label="First Pass Yield (TQM)"
            value={`${firstPassYield}%`}
            subtext="QC passed on 1st inspection"
            icon={ShieldCheck}
            accentColor="var(--status-success)"
          />
          <KPICard
            label="Farm Failure Rate"
            value={`${failureRate}%`}
            subtext="Target: < 5.0%"
            icon={AlertTriangle}
            accentColor={failureRate > 5 ? 'var(--status-danger)' : 'var(--status-success)'}
          />
          <KPICard
            label="Filament Inventory"
            value={`${totalFilamentWeightKg} kg`}
            subtext={`${lowStockSpools} Spools need reorder`}
            icon={Disc}
            accentColor={lowStockSpools > 0 ? 'var(--status-warning)' : 'var(--text-secondary)'}
          />
        </div>
      </div>

      {/* D & LOWER: OPERATIONAL FLOOR LIST / MATRIX VIEW TOGGLE + ALERTS */}
      <DashboardOpsSections
        printers={printers}
        onlinePrinters={onlinePrinters}
        availablePrinters={availablePrinters}
        printingPrinters={printingPrinters}
        availabilityPct={availabilityPct}
        recentOrders={recentOrders}
        displayJobs={displayJobs}
        tasks={tasks}
        notifications={notifications}
      />
    </div>
  );
}
