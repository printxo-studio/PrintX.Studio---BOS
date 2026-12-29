'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  LineChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  ReferenceDot,
} from 'recharts';
import {
  SlidersHorizontal,
  ArrowUpRight,
  ArrowDownRight,
  Printer,
  ChevronRight,
  Check,
  TrendingUp,
  LayoutGrid,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatCurrency } from '@/lib/calculations';
import { QuickAppsCard } from '@/components/dashboard/QuickAppsCard';

export interface MonthlyPoint {
  month: string;
  revenue: number;
  expenses: number;
  balance: number;
  ordersCount: number;
}

export interface BreakdownSlice {
  name: string;
  value: number;
  color: string;
}

export interface PrinterSnapshot {
  id: string;
  name: string;
  status: string;
  nozzleSize: number;
  totalPrintHours: number;
  successfulJobs: number;
}

export interface FlowSnapshot {
  totalRevenue: number;
  pipelineValue: number;
  paidAmount: number;
  pendingReceivables: number;
  totalExpenses: number;
  grossProfit: number;
  grossMarginPct: number;
  totalOrders: number;
  completedOrders: number;
  activeOrders: number;
  totalJobs: number;
  completedJobs: number;
  activeJobs: number;
  failedJobs: number;
}

interface DashboardAnalyticsProps {
  monthlyData: MonthlyPoint[];
  orderBreakdown: BreakdownSlice[];
  commercialBreakdown?: BreakdownSlice[];
  jobBreakdown: BreakdownSlice[];
  printers: PrinterSnapshot[];
  flow: FlowSnapshot;
}

export function DashboardAnalytics({
  monthlyData,
  orderBreakdown,
  commercialBreakdown,
  jobBreakdown,
  printers,
  flow,
}: DashboardAnalyticsProps) {
  const [heroStackTab, setHeroStackTab] = useState<'apps' | 'filters'>('apps');
  const [periodFilter, setPeriodFilter] = useState<'all' | 'month' | 'quarter'>('month');
  const [focusTag, setFocusTag] = useState<'overview' | 'commercial' | 'production'>('overview');
  const [selectedPrinterIds, setSelectedPrinterIds] = useState<string[]>(() =>
    printers.map((p) => p.id)
  );
  const [hoveredFlow, setHoveredFlow] = useState<string | null>(null);

  const togglePrinter = (id: string) => {
    setSelectedPrinterIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Filtered printers summary (actually drives UI metrics!)
  const activeSelectedPrinters = useMemo(() => {
    if (!selectedPrinterIds.length) return [];
    return printers.filter((p) => selectedPrinterIds.includes(p.id));
  }, [printers, selectedPrinterIds]);

  const selectedPrintHours = useMemo(
    () => Math.round(activeSelectedPrinters.reduce((s, p) => s + (p.totalPrintHours || 0), 0) * 10) / 10,
    [activeSelectedPrinters]
  );

  // Filtered monthly series for the Monthly Balance chart
  const visibleMonthlyData = useMemo(() => {
    if (periodFilter === 'month') return monthlyData.slice(-6);
    if (periodFilter === 'quarter') return monthlyData.slice(-3);
    return monthlyData;
  }, [monthlyData, periodFilter]);

  const peakMonth = useMemo(() => {
    if (!visibleMonthlyData.length) return null;
    return visibleMonthlyData.reduce((best, cur) =>
      cur.revenue > best.revenue ? cur : best
    );
  }, [visibleMonthlyData]);

  // Donut slices driven by focusTag
  const activeSlices =
    focusTag === 'production'
      ? jobBreakdown
      : focusTag === 'commercial' && commercialBreakdown
      ? commercialBreakdown
      : orderBreakdown;
  const activeTotal =
    focusTag === 'production'
      ? flow.totalJobs
      : focusTag === 'commercial' && commercialBreakdown
      ? commercialBreakdown.reduce((s, sl) => s + sl.value, 0)
      : flow.totalOrders;
  const nonZeroSlices = activeSlices.filter((s) => s.value > 0);
  const displaySlices =
    nonZeroSlices.length > 0
      ? nonZeroSlices
      : [{ name: 'No Data', value: 1, color: 'var(--border-default)' }];
  const topSlice = nonZeroSlices.length > 0 ? nonZeroSlices.reduce((best, cur) => (cur.value > best.value ? cur : best)) : undefined;
  const topSlicePct =
    topSlice && activeTotal > 0 ? Math.round((topSlice.value / activeTotal) * 100) : 0;

  // Sankey computation from real figures
  const totalInflow = Math.max(1, flow.totalRevenue + flow.pipelineValue);
  const revPct = Math.round((flow.totalRevenue / totalInflow) * 100);
  const pipePct = Math.max(0, 100 - revPct);

  const settledTotal = Math.max(1, flow.paidAmount + flow.pendingReceivables);
  const paidPct = Math.round((flow.paidAmount / settledTotal) * 100);
  const duePct = Math.max(0, 100 - paidPct);

  const allocTotal = Math.max(
    1,
    Math.max(0, flow.grossProfit) + flow.totalExpenses + flow.pendingReceivables
  );
  const profitPct = Math.round((Math.max(0, flow.grossProfit) / allocTotal) * 100);
  const expPct = Math.round((flow.totalExpenses / allocTotal) * 100);
  const recPct = Math.max(0, 100 - profitPct - expPct);

  const latestMonth = visibleMonthlyData[visibleMonthlyData.length - 1];
  const prevMonth = visibleMonthlyData[visibleMonthlyData.length - 2];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22, marginBottom: 24, minWidth: 0, maxWidth: '100%' }}>
      {/* ===================================================================== */}
      {/* TOP HERO ROW: CASCADE-STYLE OPERATIONS SANKEY + FLOATING FILTERS CARD */}
      {/* ===================================================================== */}
      <div className="dashboard-grid-hero">
        {/* Operations & Revenue Flow Sankey Card */}
        <div
          className="card"
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '22px 24px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              marginBottom: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em', margin: 0 }}>
                Operations Flow
              </h2>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '5px 12px',
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: 12,
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                }}
              >
                Sankey diagram
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Link href="/analytics" className="btn btn-secondary btn-sm">
                Full Analytics <ChevronRight size={13} />
              </Link>
            </div>
          </div>

          {/* Responsive SVG Sankey Canvas */}
          <div style={{ width: '100%', overflowX: 'auto' }}>
            <div style={{ minWidth: 620, position: 'relative', height: 270 }}>
              <svg
                viewBox="0 0 760 270"
                width="100%"
                height="270"
                preserveAspectRatio="none"
                style={{ display: 'block' }}
              >
                <defs>
                  <linearGradient id="sankeyCrimson" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#DC143C" stopOpacity="0.42" />
                    <stop offset="100%" stopColor="#2563EB" stopOpacity="0.24" />
                  </linearGradient>
                  <linearGradient id="sankeyDark" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#171617" stopOpacity="0.26" />
                    <stop offset="100%" stopColor="#6E6D73" stopOpacity="0.14" />
                  </linearGradient>
                  <linearGradient id="sankeyGreen" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#2563EB" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#059669" stopOpacity="0.34" />
                  </linearGradient>
                  <linearGradient id="sankeyAmber" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#2563EB" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#D97706" stopOpacity="0.28" />
                  </linearGradient>
                </defs>

                {/* Column Headers */}
                <text x="16" y="16" fill="var(--text-muted)" fontSize="11" fontWeight="600">
                  1. Revenue Source
                </text>
                <text x="275" y="16" fill="var(--text-muted)" fontSize="11" fontWeight="600">
                  2. Settlement
                </text>
                <text x="530" y="16" fill="var(--text-muted)" fontSize="11" fontWeight="600">
                  3. Allocation
                </text>

                {/* Curved Flow Ribbons: Col 1 -> Col 2 */}
                <path
                  d="M 46 38 C 160 38, 160 40, 275 40 L 275 112 C 160 112, 160 118, 46 118 Z"
                  fill="url(#sankeyCrimson)"
                  opacity={hoveredFlow && hoveredFlow !== 'rev' ? 0.35 : 0.9}
                  onMouseEnter={() => setHoveredFlow('rev')}
                  onMouseLeave={() => setHoveredFlow(null)}
                  style={{ transition: 'opacity 180ms ease', cursor: 'pointer' }}
                />
                <path
                  d="M 46 118 C 160 118, 160 148, 275 148 L 275 202 C 160 202, 160 176, 46 176 Z"
                  fill="url(#sankeyCrimson)"
                  opacity={hoveredFlow && hoveredFlow !== 'rev' ? 0.35 : 0.65}
                  onMouseEnter={() => setHoveredFlow('rev')}
                  onMouseLeave={() => setHoveredFlow(null)}
                />
                <path
                  d="M 46 202 C 160 202, 160 202, 275 202 L 275 244 C 160 244, 160 250, 46 250 Z"
                  fill="url(#sankeyDark)"
                  opacity={hoveredFlow && hoveredFlow !== 'pipe' ? 0.35 : 0.85}
                  onMouseEnter={() => setHoveredFlow('pipe')}
                  onMouseLeave={() => setHoveredFlow(null)}
                />

                {/* Curved Flow Ribbons: Col 2 -> Col 3 */}
                <path
                  d="M 305 40 C 415 40, 415 36, 530 36 L 530 92 C 415 92, 415 88, 305 88 Z"
                  fill="url(#sankeyGreen)"
                  opacity={hoveredFlow && hoveredFlow !== 'profit' ? 0.35 : 0.92}
                  onMouseEnter={() => setHoveredFlow('profit')}
                  onMouseLeave={() => setHoveredFlow(null)}
                />
                <path
                  d="M 305 88 C 415 88, 415 110, 530 110 L 530 176 C 415 176, 415 130, 305 130 Z"
                  fill="url(#sankeyCrimson)"
                  opacity={hoveredFlow && hoveredFlow !== 'exp' ? 0.35 : 0.78}
                  onMouseEnter={() => setHoveredFlow('exp')}
                  onMouseLeave={() => setHoveredFlow(null)}
                />
                <path
                  d="M 305 148 C 415 148, 415 194, 530 194 L 530 248 C 415 248, 415 244, 305 244 Z"
                  fill="url(#sankeyAmber)"
                  opacity={hoveredFlow && hoveredFlow !== 'due' ? 0.35 : 0.85}
                  onMouseEnter={() => setHoveredFlow('due')}
                  onMouseLeave={() => setHoveredFlow(null)}
                />

                {/* Stage 1 Bars */}
                <rect x="16" y="34" width="30" height="148" rx="8" fill="#DC143C" />
                <text x="31" y="54" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700">
                  {revPct}%
                </text>

                <rect x="16" y="196" width="30" height="58" rx="8" fill="#171617" />
                <text x="31" y="216" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700">
                  {pipePct}%
                </text>

                {/* Stage 2 Bars */}
                <rect x="275" y="34" width="30" height="98" rx="8" fill="#2563EB" />
                <text x="290" y="54" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700">
                  {paidPct}%
                </text>

                <rect x="275" y="144" width="30" height="110" rx="8" fill="#3B82F6" />
                <text x="290" y="164" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700">
                  {duePct}%
                </text>

                {/* Stage 3 Bars */}
                <rect x="530" y="34" width="30" height="60" rx="8" fill="#059669" />
                <text x="545" y="54" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700">
                  {profitPct}%
                </text>

                <rect x="530" y="106" width="30" height="72" rx="8" fill="#DC143C" />
                <text x="545" y="126" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700">
                  {expPct}%
                </text>

                <rect x="530" y="190" width="30" height="64" rx="8" fill="#D97706" />
                <text x="545" y="210" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700">
                  {recPct}%
                </text>
              </svg>

              {/* Floating Glass Label Cards Over Nodes */}
              <div
                style={{
                  position: 'absolute',
                  left: '7.5%',
                  top: 52,
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 12,
                  padding: '7px 12px',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 500 }}>Invoiced Revenue</div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                  {formatCurrency(flow.totalRevenue)}
                </div>
              </div>

              <div
                style={{
                  position: 'absolute',
                  left: '7.5%',
                  top: 196,
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 12,
                  padding: '7px 12px',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 500 }}>Quote Pipeline</div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                  {formatCurrency(flow.pipelineValue)}
                </div>
              </div>

              <div
                style={{
                  position: 'absolute',
                  left: '41.5%',
                  top: 44,
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 12,
                  padding: '6px 12px',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 500 }}>Collected Payments</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--status-info)' }}>
                  {formatCurrency(flow.paidAmount)}
                </div>
              </div>

              <div
                style={{
                  position: 'absolute',
                  left: '41.5%',
                  top: 156,
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 12,
                  padding: '6px 12px',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 500 }}>Awaiting Settlement</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--status-warning)' }}>
                  {formatCurrency(flow.pendingReceivables)}
                </div>
              </div>

              <div
                style={{
                  position: 'absolute',
                  left: '75.5%',
                  top: 34,
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 12,
                  padding: '6px 12px',
                  boxShadow: 'var(--shadow-sm)',
                  minWidth: 138,
                }}
              >
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 500 }}>Gross Profit</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--status-success)' }}>
                  {formatCurrency(flow.grossProfit)}
                </div>
              </div>

              <div
                style={{
                  position: 'absolute',
                  left: '75.5%',
                  top: 112,
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 12,
                  padding: '6px 12px',
                  boxShadow: 'var(--shadow-sm)',
                  minWidth: 138,
                }}
              >
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 500 }}>Operating Expenses</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-red)' }}>
                  {formatCurrency(flow.totalExpenses)}
                </div>
              </div>

              <div
                style={{
                  position: 'absolute',
                  left: '75.5%',
                  top: 192,
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 12,
                  padding: '6px 12px',
                  boxShadow: 'var(--shadow-sm)',
                  minWidth: 138,
                }}
              >
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 500 }}>Pending Receivable</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--status-warning)' }}>
                  {formatCurrency(flow.pendingReceivables)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Interactive Card Stack (Quick Apps default on top + Filters behind) */}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            paddingBottom: 14,
            minHeight: 365,
          }}
        >
          {/* Peeking Back Card in Stack (click to swap) */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => setHeroStackTab((prev) => (prev === 'apps' ? 'filters' : 'apps'))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setHeroStackTab((prev) => (prev === 'apps' ? 'filters' : 'apps'));
              }
            }}
            title={heroStackTab === 'apps' ? 'Bring Filters card to front' : 'Bring Quick Apps card to front'}
            style={{
              position: 'absolute',
              top: 12,
              left: 12,
              right: 12,
              bottom: 0,
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-default)',
              boxShadow: 'var(--shadow-sm)',
              zIndex: 1,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              paddingBottom: 2,
              transition: 'transform 160ms ease, border-color 160ms ease',
            }}
          >
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                color: 'var(--text-muted)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              {heroStackTab === 'apps' ? (
                <>
                  <SlidersHorizontal size={10} /> Filters
                </>
              ) : (
                <>
                  <LayoutGrid size={10} /> Quick Apps
                </>
              )}
            </span>
          </div>

          {/* Active Top Card in Stack */}
          <div
            className="card"
            style={{
              position: 'relative',
              zIndex: 2,
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              padding: '18px 20px',
            }}
          >
            <AnimatePresence mode="wait" initial={false}>
              {heroStackTab === 'apps' ? (
                <motion.div
                  key="stack-apps"
                  initial={{ opacity: 0, y: 8, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.985 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}
                >
                  <QuickAppsCard
                    embedded
                    headerExtra={
                      <div className="pill-group" style={{ padding: 2 }}>
                        <button
                          type="button"
                          onClick={() => setHeroStackTab('apps')}
                          className="pill-btn active"
                          style={{ padding: '3px 9px', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        >
                          <LayoutGrid size={11} /> Apps
                        </button>
                        <button
                          type="button"
                          onClick={() => setHeroStackTab('filters')}
                          className="pill-btn"
                          style={{ padding: '3px 9px', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        >
                          <SlidersHorizontal size={11} /> Filters
                        </button>
                      </div>
                    }
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="stack-filters"
                  initial={{ opacity: 0, y: 8, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.985 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 15, minHeight: 0 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <SlidersHorizontal size={16} color="var(--accent-red)" />
                      <h3 style={{ fontSize: 15.5, fontWeight: 700, margin: 0 }}>Filters</h3>
                    </div>
                    <div className="pill-group" style={{ padding: 2 }}>
                      <button
                        type="button"
                        onClick={() => setHeroStackTab('apps')}
                        className="pill-btn"
                        style={{ padding: '3px 9px', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        <LayoutGrid size={11} /> Apps
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeroStackTab('filters')}
                        className="pill-btn active"
                        style={{ padding: '3px 9px', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        <SlidersHorizontal size={11} /> Filters
                      </button>
                    </div>
                  </div>

                  {/* Time Period Pills */}
                  <div>
                    <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 7 }}>
                      Time period
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                      {[
                        { id: 'month', label: '6 Months' },
                        { id: 'quarter', label: 'Quarter' },
                        { id: 'all', label: 'All time' },
                      ].map((p) => {
                        const active = periodFilter === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setPeriodFilter(p.id as any)}
                            style={{
                              padding: '5px 12px',
                              borderRadius: 'var(--radius-full)',
                              border: active ? '1px solid var(--pill-active-bg)' : '1px solid var(--border-default)',
                              backgroundColor: active ? 'var(--pill-active-bg)' : 'var(--bg-surface)',
                              color: active ? 'var(--pill-active-text)' : 'var(--text-secondary)',
                              fontSize: 11.5,
                              fontWeight: 600,
                              cursor: 'pointer',
                              transition: 'all var(--transition-fast)',
                            }}
                          >
                            {p.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Farm Machines Checklist */}
                  <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 }}>
                      <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' }}>
                        Farm Printers ({activeSelectedPrinters.length}/{printers.length})
                      </span>
                      <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)' }}>
                        {selectedPrintHours}h logged
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 7, maxHeight: 138, overflowY: 'auto' }}>
                      {printers.map((prt) => {
                        const checked = selectedPrinterIds.includes(prt.id);
                        return (
                          <div
                            key={prt.id}
                            onClick={() => togglePrinter(prt.id)}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '7px 10px',
                              borderRadius: 12,
                              backgroundColor: 'var(--bg-surface-elevated)',
                              border: '1px solid var(--border-subtle)',
                              cursor: 'pointer',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                              <div
                                style={{
                                  width: 32,
                                  height: 22,
                                  borderRadius: 6,
                                  backgroundColor: prt.status === 'PRINTING' ? 'var(--accent-red)' : '#171617',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: '#FFFFFF',
                                  flexShrink: 0,
                                }}
                              >
                                <Printer size={12} />
                              </div>
                              <div style={{ minWidth: 0 }}>
                                <div
                                  style={{
                                    fontSize: 11.5,
                                    fontWeight: 600,
                                    color: 'var(--text-primary)',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                  }}
                                >
                                  {prt.name}
                                </div>
                                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                                  {prt.nozzleSize}mm &bull; {prt.status}
                                </div>
                              </div>
                            </div>

                            <div
                              style={{
                                width: 17,
                                height: 17,
                                borderRadius: 5,
                                backgroundColor: checked ? '#2563EB' : 'transparent',
                                border: checked ? '1px solid #2563EB' : '1px solid var(--border-strong)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#FFFFFF',
                                flexShrink: 0,
                              }}
                            >
                              {checked && <Check size={11} strokeWidth={3} />}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Focus Tags */}
                  <div>
                    <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 7 }}>
                      Report Scope
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {[
                        { id: 'overview', label: 'All metrics' },
                        { id: 'commercial', label: 'Commercial' },
                        { id: 'production', label: 'Production' },
                      ].map((tag) => {
                        const active = focusTag === tag.id;
                        return (
                          <button
                            key={tag.id}
                            type="button"
                            onClick={() => setFocusTag(tag.id as any)}
                            style={{
                              padding: '5px 11px',
                              borderRadius: 'var(--radius-full)',
                              border: active ? '1px solid var(--pill-active-bg)' : '1px solid var(--border-default)',
                              backgroundColor: active ? 'var(--pill-active-bg)' : 'var(--bg-surface)',
                              color: active ? 'var(--pill-active-text)' : 'var(--text-secondary)',
                              fontSize: 11,
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            {tag.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* CASCADE LOWER PULSE SECTION: HEADER + 3-COLUMN ANALYTICS CARDS        */}
      {/* ===================================================================== */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
        <h2 style={{ fontSize: 21, fontWeight: 700, color: 'var(--text-secondary)', margin: 0 }}>
          Operations pulse
        </h2>
        <div className="pill-group">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'commercial', label: 'Commercial' },
            { id: 'production', label: 'Production' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFocusTag(tab.id as any)}
              className={`pill-btn ${focusTag === tab.id ? 'active' : ''}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="dashboard-grid-cascade">
        {/* Column 1: Net Profit Hero Card + Frequency Sparkline Card */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Net Profit Hero Tile */}
          <div className="card" style={{ padding: '20px 22px' }}>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 500, marginBottom: 8 }}>
              Net Operating Profit
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
                {flow.grossProfit >= 0 ? '+ ' : ''}
                {formatCurrency(flow.grossProfit)}
              </div>
              <span
                style={{
                  padding: '5px 12px',
                  borderRadius: 'var(--radius-full)',
                  fontSize: 12.5,
                  fontWeight: 700,
                  backgroundColor: flow.grossMarginPct >= 0 ? '#10B981' : '#EF4444',
                  color: '#FFFFFF',
                }}
              >
                {flow.grossMarginPct >= 0 ? '+' : ''}
                {flow.grossMarginPct}%
              </span>
            </div>
          </div>

          {/* Order / Print Frequency Sparkline Card */}
          <div className="card" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
              <div>
                <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>Order Frequency</h3>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  Monthly count of studio orders
                </p>
              </div>
              <span
                style={{
                  backgroundColor: 'var(--bg-tooltip)',
                  color: 'var(--text-tooltip)',
                  borderRadius: 8,
                  padding: '3px 9px',
                  fontSize: 11.5,
                  fontWeight: 700,
                }}
              >
                {flow.totalOrders}
              </span>
            </div>

            <div style={{ width: '100%', height: 95 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={visibleMonthlyData} margin={{ top: 12, right: 10, left: 10, bottom: 6 }}>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-tooltip)',
                      border: 'none',
                      borderRadius: 8,
                      color: 'var(--text-tooltip)',
                      fontSize: 11.5,
                    }}
                    formatter={(val: any) => [`${val} orders`, 'Orders']}
                  />
                  <Line
                    type="monotone"
                    dataKey="ordersCount"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: 'var(--bg-card)', stroke: '#2563EB', strokeWidth: 2 }}
                    activeDot={{ r: 5.5, fill: '#DC143C', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                  {latestMonth && (
                    <ReferenceDot
                      x={latestMonth.month}
                      y={latestMonth.ordersCount}
                      r={5}
                      fill="#FFFFFF"
                      stroke="#171617"
                      strokeWidth={2.5}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                <span style={{ color: 'var(--text-muted)' }}>Completed Orders</span>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  {flow.completedOrders} <ArrowUpRight size={13} color="var(--status-success)" />
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                <span style={{ color: 'var(--text-muted)' }}>Active / Queued Jobs</span>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  {flow.activeJobs} <ArrowDownRight size={13} color="var(--status-warning)" />
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Column 2: Cascade Segmented Donut Card */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div>
              <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>
                {focusTag === 'production'
                  ? 'Production Mix'
                  : focusTag === 'commercial'
                  ? 'Invoice Settlement'
                  : 'Order Sources'}
              </h3>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                {focusTag === 'production'
                  ? 'Print job execution status'
                  : focusTag === 'commercial'
                  ? 'Active invoice payment breakdown'
                  : 'Workflow stage distribution'}
              </p>
            </div>
            {topSlice && (
              <span
                style={{
                  backgroundColor: 'var(--bg-tooltip)',
                  color: 'var(--text-tooltip)',
                  borderRadius: 8,
                  padding: '3px 9px',
                  fontSize: 11.5,
                  fontWeight: 700,
                }}
              >
                {topSlicePct}%
              </span>
            )}
          </div>

          <div style={{ position: 'relative', width: '100%', height: 185 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={displaySlices}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={84}
                  paddingAngle={nonZeroSlices.length > 1 ? 4 : 0}
                  stroke="none"
                  cornerRadius={5}
                >
                  {displaySlices.map((entry, idx) => (
                    <Cell key={`slice-${idx}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 12,
                    boxShadow: 'var(--shadow-md)',
                    color: 'var(--text-primary)',
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Center Total */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
              }}
            >
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 500 }}>Total</span>
              <span style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.05 }}>
                {activeTotal}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {activeSlices.map((slice) => {
              const pct = activeTotal > 0 ? Math.round((slice.value / activeTotal) * 100) : 0;
              return (
                <div
                  key={slice.name}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 12.5,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary)' }}>
                    <span
                      style={{
                        width: 9,
                        height: 9,
                        borderRadius: '50%',
                        backgroundColor: slice.color,
                        flexShrink: 0,
                      }}
                    />
                    <span>{slice.name}</span>
                  </div>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{pct}%</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Column 3: Cascade Monthly Balance Pill-Bar + Smooth Line Chart */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <h3 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>Monthly Balance</h3>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                Revenue volume &amp; net margin trend
              </p>
            </div>
            {peakMonth && (
              <span
                style={{
                  backgroundColor: 'var(--bg-tooltip)',
                  color: 'var(--text-tooltip)',
                  borderRadius: 8,
                  padding: '4px 10px',
                  fontSize: 11.5,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <TrendingUp size={12} /> Peak: {formatCurrency(peakMonth.revenue)}
              </span>
            )}
          </div>

          <div style={{ width: '100%', height: 195 }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={visibleMonthlyData} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                <XAxis
                  dataKey="month"
                  stroke="var(--text-tertiary)"
                  fontSize={11.5}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="var(--text-tertiary)"
                  fontSize={11.5}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) =>
                    `₹${Math.abs(val) >= 1000 ? `${Math.round(val / 1000)}k` : val}`
                  }
                />
                <Tooltip
                  cursor={{ fill: 'rgba(220, 20, 60, 0.05)' }}
                  contentStyle={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 12,
                    boxShadow: 'var(--shadow-md)',
                    color: 'var(--text-primary)',
                    fontSize: 12,
                  }}
                  formatter={(val: any, name: string) => [formatCurrency(Number(val)), name]}
                />
                <Bar dataKey="revenue" name="Revenue" radius={[10, 10, 4, 4]} maxBarSize={42}>
                  {visibleMonthlyData.map((entry, idx) => {
                    const isPeak = peakMonth && entry.month === peakMonth.month;
                    return (
                      <Cell
                        key={`bar-${idx}`}
                        fill={isPeak ? '#DC143C' : 'var(--chart-bar-crimson-soft)'}
                      />
                    );
                  })}
                </Bar>
                <Line
                  type="monotone"
                  dataKey="balance"
                  name="Net Balance"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: 'var(--bg-card)', stroke: '#2563EB', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: '#DC143C', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: 12,
              fontSize: 12.5,
            }}
          >
            {latestMonth && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-muted)' }}>{latestMonth.month} (Current)</span>
                <div style={{ display: 'flex', gap: 16, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                  <span style={{ color: 'var(--status-success)' }}>+{formatCurrency(latestMonth.revenue)}</span>
                  <span style={{ color: 'var(--text-secondary)' }}>-{formatCurrency(latestMonth.expenses)}</span>
                </div>
              </div>
            )}
            {prevMonth && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-muted)' }}>{prevMonth.month} (Previous)</span>
                <div style={{ display: 'flex', gap: 16, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                  <span style={{ color: 'var(--status-success)' }}>+{formatCurrency(prevMonth.revenue)}</span>
                  <span style={{ color: 'var(--text-muted)' }}>-{formatCurrency(prevMonth.expenses)}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
