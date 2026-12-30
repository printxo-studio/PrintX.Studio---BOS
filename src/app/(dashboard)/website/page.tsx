'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Globe,
  Users,
  UserPlus,
  ShoppingCart,
  Clock,
  CheckCircle2,
  XCircle,
  DollarSign,
  AlertCircle,
  FileSpreadsheet,
  UploadCloud,
  Heart,
  RefreshCw,
  ArrowRight,
  Star,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { KPICard } from '@/components/ui/KPICard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import GlideSelect from '@/components/ui/GlideSelect';
import { formatCurrency } from '@/lib/calculations';

export default function WebsiteDashboardPage() {
  const [range, setRange] = useState('all');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = async (selectedRange: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/website/overview?range=${selectedRange}`);
      if (res.ok) {
        setData(await res.json());
      }
    } catch (e) {
      console.error('Failed to load website overview:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview(range);
  }, [range]);

  const kpis = data?.kpis || {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Globe size={24} color="var(--accent-red)" /> Website Management Overview
          </h1>
          <p className="page-subtitle">
            Centralized e-commerce telemetry &bull; Live storefront customers, orders, quotes, wishlists &amp; reviews
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <GlideSelect
            size="sm"
            value={range}
            onChange={(v) => setRange(v)}
            options={[
              { value: 'all', label: 'All Time' },
              { value: 'today', label: 'Today' },
              { value: '7d', label: 'Last 7 Days' },
              { value: '30d', label: 'Last 30 Days' },
              { value: '90d', label: 'Last 90 Days' },
            ]}
            ariaLabel="Date range filter"
          />
          <button onClick={() => loadOverview(range)} className="btn btn-secondary btn-sm">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <Link href="/website/analytics" className="btn btn-primary btn-sm">
            Full Analytics <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="kpi-grid" style={{ gap: 12, marginBottom: 0 }}>
        <KPICard label="Website Customers" value={kpis.totalWebsiteCustomers ?? 0} icon={Users} subtext={`${kpis.activeCustomers ?? 0} active`} />
        <KPICard label="New Registrations" value={kpis.newRegistrations ?? 0} icon={UserPlus} subtext="Selected period" accentColor="#2563EB" />
        <KPICard label="Website Orders" value={kpis.totalWebsiteOrders ?? 0} icon={ShoppingCart} subtext={`${kpis.completedOrders ?? 0} completed`} />
        <KPICard label="Pending Orders" value={kpis.pendingOrders ?? 0} icon={Clock} subtext={`${kpis.cancelledOrders ?? 0} cancelled`} accentColor="#D97706" />
        <KPICard label="Website Revenue" value={formatCurrency(kpis.totalWebsiteRevenue ?? 0)} icon={DollarSign} subtext="Paid non-cancelled orders" accentColor="#059669" />
        <KPICard label="Pending Payments" value={formatCurrency(kpis.pendingPayments ?? 0)} icon={AlertCircle} subtext="Awaiting settlement" accentColor="#DC143C" />
        <KPICard label="Quotations" value={kpis.totalQuotations ?? 0} icon={FileSpreadsheet} subtext={`${kpis.pendingQuotations ?? 0} pending`} />
        <KPICard label="Custom Requests" value={kpis.customPrintRequests ?? 0} icon={UploadCloud} subtext={`${kpis.wishlistActivityCount ?? 0} wishlist saves`} accentColor="#7C3AED" />
      </div>

      {/* Quick Module Shortcuts */}
      <div className="card" style={{ padding: '14px 18px', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Website Modules
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {[
            { label: 'Customers', href: '/website/customers' },
            { label: 'Products', href: '/website/products' },
            { label: 'Categories', href: '/website/categories' },
            { label: 'Materials & Colours', href: '/website/materials' },
            { label: 'Orders', href: '/website/orders' },
            { label: 'Wishlists', href: '/website/wishlists' },
            { label: 'Custom Requests', href: '/website/custom-requests' },
            { label: 'Quotations', href: '/website/quotes' },
            { label: 'Reviews', href: '/website/reviews' },
            { label: 'Storefront & Promos', href: '/website/storefront' },
          ].map((m) => (
            <Link key={m.href} href={m.href} className="btn btn-secondary btn-sm">
              {m.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Charts Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16 }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Revenue &amp; Order Trend</h3>
          </div>
          <div style={{ width: '100%', height: 240 }}>
            {(data?.revenueTrend || []).length === 0 ? (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 12.5 }}>
                No order revenue records in selected timeframe.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.revenueTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="revenue" stroke="#DC143C" fill="rgba(220,20,60,0.16)" name="Revenue (₹)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Popular Categories &amp; Materials</h3>
          </div>
          <div style={{ width: '100%', height: 240 }}>
            {(data?.popularCategories || []).length === 0 ? (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 12.5 }}>
                No category order or wishlist activity recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.popularCategories}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip />
                  <Bar dataKey="orders" fill="#DC143C" radius={[6, 6, 0, 0]} name="Ordered Units" />
                  <Bar dataKey="wishlists" fill="#2563EB" radius={[6, 6, 0, 0]} name="Wishlists" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Tables Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16 }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><Heart size={16} color="var(--accent-red)" /> Most Wishlisted &amp; Viewed Products</h3>
            <Link href="/website/wishlists" className="btn btn-ghost btn-sm">View All</Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(data?.mostWishlistedProducts || []).length === 0 && (data?.mostViewedProducts || []).length === 0 ? (
              <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No product views or wishlist saves recorded yet.</p>
            ) : (
              <>
                {(data?.mostWishlistedProducts || []).map((w: any) => (
                  <div key={w.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: 10, backgroundColor: 'var(--bg-surface-elevated)' }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{w.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{w.category}</div>
                    </div>
                    <span className="badge badge-accent">{w.count} saves</span>
                  </div>
                ))}
                {(data?.mostViewedProducts || []).slice(0, 4).map((p: any) => (
                  <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: 10, backgroundColor: 'var(--bg-surface-elevated)' }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{p.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.sku} &bull; {p.materialName || 'PLA'}</div>
                    </div>
                    <span className="badge badge-info">{p.viewCount || 0} views</span>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><Star size={16} color="#D97706" /> Recent Reviews</h3>
            <Link href="/website/reviews" className="btn btn-ghost btn-sm">Moderate</Link>
          </div>
          {(data?.recentReviews || []).length === 0 ? (
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No customer reviews submitted yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data.recentReviews.slice(0, 5).map((r: any) => (
                <div key={r.id} style={{ padding: '10px 12px', borderRadius: 10, backgroundColor: 'var(--bg-surface-elevated)', display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{r.reviewerName} &bull; {r.rating}/5 ★</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{r.product?.name}</div>
                    {r.comment && <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>{r.comment}</div>}
                  </div>
                  <StatusBadge status={r.isPublished ? 'APPROVED' : r.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title"><Activity size={16} color="var(--accent-red)" /> Recent Customer Activities</h3>
          <span className="badge badge-neutral">{(data?.recentActivities || []).length} events</span>
        </div>
        {(data?.recentActivities || []).length === 0 ? (
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No tracked storefront activities yet.</p>
        ) : (
          <div className="table-container" style={{ boxShadow: 'none' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Customer</th>
                  <th>Product / Category</th>
                  <th>Material / Colour</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {data.recentActivities.map((act: any) => (
                  <tr key={act.id}>
                    <td><StatusBadge status={act.eventType} /></td>
                    <td>{act.customer ? `${act.customer.name} (${act.customer.email || 'no email'})` : act.sessionId || 'Guest'}</td>
                    <td>{act.product?.name || act.categorySlug || '—'}</td>
                    <td>{[act.material, act.color].filter(Boolean).join(' / ') || '—'}</td>
                    <td style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{new Date(act.createdAt).toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
