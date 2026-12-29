'use client';

import React, { useState, useCallback } from 'react';
import Link from 'next/link';
import { KPICard } from '@/components/ui/KPICard';
import { DashboardAnalytics } from '@/components/dashboard/DashboardAnalytics';
import { DashboardOpsSections } from '@/components/dashboard/DashboardOpsSections';
import { QuickAppsCard } from '@/components/dashboard/QuickAppsCard';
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
  RefreshCw,
} from 'lucide-react';
import { formatCurrency } from '@/lib/calculations';
import { apiFetch, formatRelativeTime, useLiveRefresh } from '@/lib/live';
import type { DashboardPayload } from '@/lib/dashboard-data';

export function DashboardLiveClient({ initialData }: { initialData: DashboardPayload }) {
  const [data, setData] = useState<DashboardPayload>(initialData);
  const [refreshing, setRefreshing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const fetchLiveDashboard = useCallback(async (manual = false) => {
    try {
      if (manual) setRefreshing(true);
      const res = await apiFetch('/api/dashboard');
      if (!res.ok) {
        setSyncError('Live telemetry sync paused — retrying...');
        return;
      }
      const next: DashboardPayload = await res.json();
      setData(next);
      setSyncError(null);
    } catch {
      setSyncError('Connection issue — showing last synced data');
    } finally {
      if (manual) setRefreshing(false);
    }
  }, []);

  // Poll every 10s while visible + instant refresh on any mutation event or cross-tab update
  useLiveRefresh(() => fetchLiveDashboard(false), {
    intervalMs: 10000,
    refreshOnFocus: true,
  });

  const { kpis, printers, recentOrders, displayJobs, tasks, notifications, monthlyData, orderBreakdown, commercialBreakdown, jobBreakdown, currency } = data;
  const fmt = (val: number) => formatCurrency(val, currency || 'INR');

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
          <span
            className="badge badge-neutral"
            style={{ padding: '6px 11px', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 6 }}
            title="All KPI cards, charts, fleet metrics, and alerts auto-update live"
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                backgroundColor: syncError ? 'var(--status-warning)' : 'var(--status-success)',
              }}
            />
            {syncError ? 'Reconnecting' : `Live • ${formatRelativeTime(data.timestamp)}`}
          </span>
          <button
            type="button"
            onClick={() => fetchLiveDashboard(true)}
            className="btn btn-secondary btn-sm"
            style={{ padding: '6px 10px' }}
            title="Sync all cards now"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
          </button>
          <div className="badge badge-success" style={{ padding: '7px 14px', fontSize: 12 }}>
            ● Farm Online: {kpis.onlinePrinters}/{printers.length} Printers
          </div>
          <Link href="/command-center" className="btn btn-secondary btn-sm">
            Daily Command Center <ChevronRight size={14} />
          </Link>
        </div>
      </div>

      {data.dbError && (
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

      {/* FLOW SANKEY, FILTERS & OPERATIONS PULSE */}
      <DashboardAnalytics
        monthlyData={monthlyData}
        orderBreakdown={orderBreakdown}
        commercialBreakdown={commercialBreakdown}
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
          totalRevenue: kpis.totalRevenue,
          pipelineValue: kpis.pipelineValue,
          paidAmount: kpis.paidAmount,
          pendingReceivables: kpis.pendingPayments,
          totalExpenses: kpis.totalExpenses,
          grossProfit: kpis.estimatedGrossProfit,
          grossMarginPct: kpis.grossMargin,
          totalOrders: kpis.totalOrders,
          completedOrders: orderBreakdown.find((s) => s.name === 'Completed / Delivered')?.value || 0,
          activeOrders:
            (orderBreakdown.find((s) => s.name === 'Confirmed / Draft')?.value || 0) +
            (orderBreakdown.find((s) => s.name === 'In Production / Ready')?.value || 0),
          totalJobs: kpis.totalJobCount,
          completedJobs: kpis.completedJobs,
          activeJobs: kpis.activeJobs,
          failedJobs: kpis.failedJobs,
        }}
      />

      {/* A. QUICK APPS LAUNCHER & COMMERCIAL REVENUE OVERVIEW */}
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
          Quick Apps &amp; Commercial Overview
        </div>
        <div className="dashboard-quickapps-row">
          <QuickAppsCard />
          <div className="dashboard-kpi-2x2">
            <KPICard
              label="Total Revenue"
              value={fmt(kpis.totalRevenue)}
              subtext="From issued & paid invoices"
              icon={DollarSign}
              accentColor="var(--status-success)"
            />
            <KPICard
              label="Gross Profit"
              value={fmt(kpis.estimatedGrossProfit)}
              subtext={`${kpis.grossMargin}% Gross Margin`}
              icon={TrendingUp}
              accentColor="var(--status-info)"
            />
            <KPICard
              label="Total Orders"
              value={kpis.totalOrders}
              subtext={`Avg Order: ${fmt(kpis.averageOrderValue)}`}
              icon={ShoppingBag}
              accentColor="var(--accent-red)"
            />
            <KPICard
              label="Pending Receivables"
              value={fmt(kpis.pendingPayments)}
              subtext="Issued, partial & overdue"
              icon={DollarSign}
              accentColor="var(--status-warning)"
            />
          </div>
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
            value={kpis.activeJobs}
            subtext={`${kpis.completedJobs} Completed / ${kpis.failedJobs} Failed`}
            icon={Cpu}
            accentColor="var(--status-purple)"
          />
          <KPICard
            label="First Pass Yield (TQM)"
            value={`${kpis.firstPassYield}%`}
            subtext="QC passed on 1st inspection"
            icon={ShieldCheck}
            accentColor="var(--status-success)"
          />
          <KPICard
            label="Farm Failure Rate"
            value={`${kpis.failureRate}%`}
            subtext="Target: < 5.0%"
            icon={AlertTriangle}
            accentColor={kpis.failureRate > 5 ? 'var(--status-danger)' : 'var(--status-success)'}
          />
          <KPICard
            label="Filament Inventory"
            value={`${kpis.totalFilamentWeightKg} kg`}
            subtext={`${kpis.lowStockSpools} Spools need reorder`}
            icon={Disc}
            accentColor={kpis.lowStockSpools > 0 ? 'var(--status-warning)' : 'var(--text-secondary)'}
          />
        </div>
      </div>

      {/* OPERATIONAL FLOOR LIST / MATRIX VIEW TOGGLE + LIVE ALERTS */}
      <DashboardOpsSections
        printers={printers}
        onlinePrinters={kpis.onlinePrinters}
        availablePrinters={kpis.availablePrinters}
        printingPrinters={kpis.printingPrinters}
        availabilityPct={kpis.availabilityPct}
        recentOrders={recentOrders}
        displayJobs={displayJobs}
        tasks={tasks}
        notifications={notifications}
        unreadAlertsCount={kpis.unreadAlertsCount}
      />
    </div>
  );
}
