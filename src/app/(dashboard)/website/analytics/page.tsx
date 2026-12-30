'use client';

import React, { useEffect, useState } from 'react';
import {
  TrendingUp,
  Users,
  Package,
  Layers,
  Palette,
  Heart,
  UploadCloud,
  DollarSign,
  Lightbulb,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { KPICard } from '@/components/ui/KPICard';
import GlideSelect from '@/components/ui/GlideSelect';
import { formatCurrency } from '@/lib/calculations';

const COLORS = ['#DC143C', '#2563EB', '#059669', '#D97706', '#7C3AED', '#EC4899'];

export default function WebsiteAnalyticsPage() {
  const [range, setRange] = useState('all');
  const [tab, setTab] = useState<'insights' | 'customers' | 'products' | 'materials' | 'wishlists' | 'custom' | 'sales'>('insights');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = async (selectedRange: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/website/analytics?range=${selectedRange}`);
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics(range);
  }, [range]);

  const cust = data?.customerAnalytics || {};
  const prod = data?.productAnalytics || {};
  const mat = data?.materialAnalytics || {};
  const col = data?.colorAnalytics || {};
  const wish = data?.wishlistAnalytics || {};
  const custom = data?.customPrintingAnalytics || {};
  const sales = data?.salesAnalytics || {};
  const funnel = data?.funnel || {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title"><TrendingUp size={24} color="var(--accent-red)" /> Website Analytics &amp; Business Insights</h1>
          <p className="page-subtitle">
            Measured storefront behaviour, purchasing patterns, material demand &amp; product development opportunities
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <GlideSelect
            size="sm"
            value={range}
            onChange={setRange}
            options={[
              { value: 'all', label: 'All Time' },
              { value: '7d', label: 'Last 7 Days' },
              { value: '30d', label: 'Last 30 Days' },
              { value: '90d', label: 'Last 90 Days' },
            ]}
            ariaLabel="Date range"
          />
          <button onClick={() => loadAnalytics(range)} className="btn btn-secondary btn-sm">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {[
          { id: 'insights', label: 'Business Insights (10)', icon: Lightbulb },
          { id: 'sales', label: 'Sales & Funnel', icon: DollarSign },
          { id: 'customers', label: 'Customers', icon: Users },
          { id: 'products', label: 'Products & Categories', icon: Package },
          { id: 'materials', label: 'Materials & Colours', icon: Palette },
          { id: 'wishlists', label: 'Wishlists', icon: Heart },
          { id: 'custom', label: 'Custom Printing', icon: UploadCloud },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.id} onClick={() => setTab(t.id as any)} className={`btn btn-sm ${tab === t.id ? 'btn-primary' : 'btn-secondary'}`}>
              <Icon size={13} /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'insights' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="kpi-grid" style={{ gap: 12, marginBottom: 0 }}>
            <KPICard label="Paid Revenue" value={formatCurrency(sales.totalRevenue ?? 0)} icon={DollarSign} accentColor="#059669" subtext={`${sales.paidOrdersCount ?? 0} paid orders`} />
            <KPICard label="Registered Customers" value={cust.totalCustomers ?? 0} icon={Users} subtext={`${cust.retentionRatePct ?? 0}% returning`} />
            <KPICard label="Wishlist Saves" value={wish.totalAdditions ?? 0} icon={Heart} accentColor="#DC143C" />
            <KPICard label="Custom Requests" value={custom.totalRequests ?? 0} icon={UploadCloud} accentColor="#7C3AED" subtext={`${custom.quoteAcceptanceRatePct ?? 0}% quote acceptance`} />
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="card-title"><Lightbulb size={16} color="#D97706" /> Business Development Insights (Measured vs Calculated)</h3>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 12 }}>
              {(data?.businessDevelopmentInsights || []).map((ins: any, idx: number) => (
                <div key={idx} style={{ padding: 14, borderRadius: 12, backgroundColor: 'var(--bg-surface-elevated)', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{ins.question}</div>
                  <div style={{ fontSize: 11, color: 'var(--accent-red)', fontWeight: 600, marginTop: 3 }}>{ins.basis}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 6 }}>{ins.finding}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'sales' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="kpi-grid" style={{ gap: 12, marginBottom: 0 }}>
            <KPICard label="Total Sales (Paid)" value={formatCurrency(sales.totalRevenue ?? 0)} icon={DollarSign} accentColor="#059669" />
            <KPICard label="Average Order Value" value={formatCurrency(sales.averageOrderValue ?? 0)} icon={DollarSign} />
            <KPICard label="Cancellation Rate" value={`${sales.cancellationRatePct ?? 0}%`} icon={DollarSign} accentColor="#DC143C" />
            <KPICard label="Repeat Buyers" value={sales.repeatPurchaseCustomers ?? 0} icon={Users} accentColor="#2563EB" />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16 }}>
            <div className="card">
              <div className="card-header"><h3 className="card-title">Revenue Trend (Paid Non-Cancelled Orders)</h3></div>
              <div style={{ width: '100%', height: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sales.salesTrend || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="revenue" stroke="#059669" fill="rgba(5,150,105,0.16)" name="Revenue (₹)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card">
              <div className="card-header"><h3 className="card-title">Conversion Funnel (Tracked Events)</h3></div>
              <div style={{ width: '100%', height: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={[
                    { stage: 'Product Views', count: funnel.productViews ?? 0 },
                    { stage: 'Cart Adds', count: funnel.cartAdds ?? 0 },
                    { stage: 'Checkout Starts', count: funnel.checkoutStarts ?? 0 },
                    { stage: 'Paid Orders', count: funnel.completedOrders ?? 0 },
                  ]}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                    <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#DC143C" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'customers' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="kpi-grid" style={{ gap: 12, marginBottom: 0 }}>
            <KPICard label="Total Customers" value={cust.totalCustomers ?? 0} icon={Users} />
            <KPICard label="Returning Customers" value={cust.returningCustomers ?? 0} icon={Users} accentColor="#059669" />
            <KPICard label="Retention Rate" value={`${cust.retentionRatePct ?? 0}%`} icon={TrendingUp} accentColor="#2563EB" />
            <KPICard label="Avg Customer Spend" value={formatCurrency(cust.avgCustomerSpend ?? 0)} icon={DollarSign} subtext={`Freq: ${cust.avgPurchaseFrequency ?? 0} orders/buyer`} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
            <div className="card">
              <div className="card-header"><h3 className="card-title">New Registrations Over Time</h3></div>
              <div style={{ width: '100%', height: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cust.customerGrowth || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} name="Registrations" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="card">
              <div className="card-header"><h3 className="card-title">Customer Segmentation</h3></div>
              <div style={{ width: '100%', height: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={cust.segments || []} dataKey="count" nameKey="segment" cx="50%" cy="50%" outerRadius={80} label>
                      {(cust.segments || []).map((_: any, i: number) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'products' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16 }}>
          <div className="card">
            <div className="card-header"><h3 className="card-title">Category Performance</h3></div>
            <div className="table-container" style={{ boxShadow: 'none' }}>
              <table className="data-table">
                <thead><tr><th>Category</th><th>Sold Units</th><th>Wishlists</th><th>Paid Revenue</th></tr></thead>
                <tbody>
                  {(prod.categoryPerformance || []).map((c: any) => (
                    <tr key={c.category}><td><strong>{c.category}</strong></td><td>{c.unitsSold}</td><td>{c.wishlists}</td><td>{formatCurrency(c.revenue)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="card">
            <div className="card-header"><h3 className="card-title">Top Products (Views, Wishlists, Purchases)</h3></div>
            <div className="table-container" style={{ boxShadow: 'none' }}>
              <table className="data-table">
                <thead><tr><th>Product</th><th>Views</th><th>Wishlists</th><th>Purchased</th><th>Revenue</th></tr></thead>
                <tbody>
                  {(prod.mostPurchased || []).map((p: any) => (
                    <tr key={p.id}><td><strong>{p.name}</strong></td><td>{p.views}</td><td>{p.wishlists}</td><td>{p.purchases}</td><td>{formatCurrency(p.revenue)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'materials' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16 }}>
          <div className="card">
            <div className="card-header"><h3 className="card-title"><Layers size={16} /> Material Demand</h3></div>
            <div className="table-container" style={{ boxShadow: 'none' }}>
              <table className="data-table">
                <thead><tr><th>Material</th><th>Sold Units</th><th>Custom Requests</th><th>Wishlists</th><th>Revenue</th></tr></thead>
                <tbody>
                  {(mat.materials || []).map((m: any) => (
                    <tr key={m.material}><td><strong>{m.material}</strong></td><td>{m.units}</td><td>{m.customRequests}</td><td>{m.wishlists}</td><td>{formatCurrency(m.revenue)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="card">
            <div className="card-header"><h3 className="card-title"><Palette size={16} /> Colour &amp; Multicolour Demand</h3></div>
            <div className="table-container" style={{ boxShadow: 'none' }}>
              <table className="data-table">
                <thead><tr><th>Colour</th><th>Orders</th><th>Custom</th><th>Wishlists</th><th>Multicolour</th></tr></thead>
                <tbody>
                  {(col.colors || []).map((c: any) => (
                    <tr key={c.color}><td><strong>{c.color}</strong></td><td>{c.orders}</td><td>{c.customRequests}</td><td>{c.wishlists}</td><td>{c.multicolour}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'wishlists' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16 }}>
          <div className="card">
            <div className="card-header"><h3 className="card-title">Wishlist Activity Over Time</h3></div>
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={wish.timeline || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#DC143C" radius={[6, 6, 0, 0]} name="Wishlist Additions" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="card">
            <div className="card-header"><h3 className="card-title">Saved Frequently Without Purchase</h3></div>
            <div className="table-container" style={{ boxShadow: 'none' }}>
              <table className="data-table">
                <thead><tr><th>Product</th><th>Wishlists</th><th>Views</th><th>Purchases</th></tr></thead>
                <tbody>
                  {(wish.highInterestLowConversion || []).map((p: any) => (
                    <tr key={p.id}><td><strong>{p.name}</strong></td><td>{p.wishlists}</td><td>{p.views}</td><td>{p.purchases}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'custom' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="kpi-grid" style={{ gap: 12, marginBottom: 0 }}>
            <KPICard label="Total Custom Requests" value={custom.totalRequests ?? 0} icon={UploadCloud} />
            <KPICard label="Quote Acceptance Rate" value={`${custom.quoteAcceptanceRatePct ?? 0}%`} icon={TrendingUp} accentColor="#059669" />
            <KPICard label="Custom → Order Conversion" value={`${custom.customConversionRatePct ?? 0}%`} icon={TrendingUp} accentColor="#2563EB" />
            <KPICard label="Average Quote Value" value={formatCurrency(custom.avgQuoteValue ?? 0)} icon={DollarSign} subtext={`${custom.multicolourRequests ?? 0} multicolour • ${custom.modelFreeRequests ?? 0} model-free`} />
          </div>
          <div className="card">
            <div className="card-header"><h3 className="card-title">Uploaded 3D File Formats</h3></div>
            {(custom.fileFormats || []).length === 0 ? (
              <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No 3D files uploaded yet.</p>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {custom.fileFormats.map((f: any) => (
                  <span key={f.format} className="badge badge-info">{f.format}: {f.count} file(s)</span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
