'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart, RefreshCw, TrendingUp, AlertTriangle } from 'lucide-react';
import { KPICard } from '@/components/ui/KPICard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatCurrency } from '@/lib/calculations';

export default function WebsiteWishlistsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchWishlists = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/website/wishlists');
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWishlists();
  }, []);

  const summary = data?.summary || {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title"><Heart size={24} color="var(--accent-red)" /> Wishlist &amp; Customer Interest</h1>
          <p className="page-subtitle">Track saved products, material/colour preferences &amp; wishlist-to-purchase conversion</p>
        </div>
        <button onClick={fetchWishlists} className="btn btn-secondary btn-sm">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="kpi-grid" style={{ gap: 12, marginBottom: 0 }}>
        <KPICard label="Total Wishlist Saves" value={summary.totalWishlists ?? 0} icon={Heart} accentColor="#DC143C" />
        <KPICard label="Interested Customers" value={summary.uniqueCustomers ?? 0} icon={Heart} />
        <KPICard label="Converted to Orders" value={summary.convertedCount ?? 0} icon={TrendingUp} accentColor="#059669" />
        <KPICard label="Wishlist → Purchase Rate" value={`${summary.conversionRatePct ?? 0}%`} icon={TrendingUp} accentColor="#2563EB" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
        <div className="card">
          <div className="card-header"><h3 className="card-title">Most Wishlisted Products</h3></div>
          {(data?.mostWishlistedProducts || []).length === 0 ? (
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No wishlist saves yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {data.mostWishlistedProducts.slice(0, 6).map((p: any) => (
                <div key={p.productId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: 10, backgroundColor: 'var(--bg-surface-elevated)' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{p.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.category} &bull; {p.material}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span className="badge badge-accent">{p.wishlistCount} saves</span>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{p.convertedWishlists} converted</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header"><h3 className="card-title"><AlertTriangle size={16} color="#D97706" /> High Interest, Zero Purchase</h3></div>
          {(data?.highInterestLowConversion || []).length === 0 ? (
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No unconverted high-interest products right now.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {data.highInterestLowConversion.slice(0, 6).map((p: any) => (
                <div key={p.productId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: 10, backgroundColor: 'var(--bg-surface-elevated)' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{p.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{formatCurrency(p.sellingPrice)} &bull; Stock: {p.stockQuantity}</div>
                  </div>
                  <span className="badge badge-warning">{p.wishlistCount} saves / 0 buys</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header"><h3 className="card-title">Interest by Category, Material &amp; Colour</h3></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12.5 }}>
            <div>
              <strong style={{ color: 'var(--text-muted)', fontSize: 11 }}>CATEGORIES</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                {(data?.popularCategories || []).map((c: any) => (
                  <span key={c.name} className="badge badge-neutral">{c.name}: {c.count}</span>
                ))}
              </div>
            </div>
            <div>
              <strong style={{ color: 'var(--text-muted)', fontSize: 11 }}>MATERIALS</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                {(data?.popularMaterials || []).map((m: any) => (
                  <span key={m.name} className="badge badge-info">{m.name}: {m.count}</span>
                ))}
              </div>
            </div>
            <div>
              <strong style={{ color: 'var(--text-muted)', fontSize: 11 }}>COLOURS</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                {(data?.popularColors || []).map((c: any) => (
                  <span key={c.name} className="badge badge-purple">{c.name}: {c.count}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><h3 className="card-title">Customer Wishlist Activity</h3></div>
        <div className="table-container" style={{ boxShadow: 'none' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Wishlisted Product</th>
                <th>Category</th>
                <th>Material &amp; Colour</th>
                <th>Availability</th>
                <th>Added Date</th>
                <th>Related Orders</th>
              </tr>
            </thead>
            <tbody>
              {(data?.items || []).length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>No wishlist records yet.</td></tr>
              ) : (
                data.items.map((it: any) => (
                  <tr key={it.id}>
                    <td>
                      {it.customer ? (
                        <Link href={`/website/customers/${it.customer.id}`} style={{ fontWeight: 600, color: 'var(--accent-red)' }}>
                          {it.customer.name}
                        </Link>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>Guest ({it.sessionId || 'session'})</span>
                      )}
                    </td>
                    <td style={{ fontWeight: 600 }}>{it.product?.name}</td>
                    <td>{it.product?.category}</td>
                    <td>{it.material} &bull; {it.color}</td>
                    <td><StatusBadge status={it.product?.stockQuantity > 0 && it.product?.isPublished ? 'IN_STOCK' : 'LOW'} label={it.product?.stockQuantity > 0 ? `${it.product.stockQuantity} in stock` : 'Out of stock'} /></td>
                    <td style={{ fontSize: 12 }}>{new Date(it.createdAt).toLocaleDateString('en-IN')}</td>
                    <td>{it.relatedOrderNumbers?.length > 0 ? it.relatedOrderNumbers.join(', ') : it.converted ? 'Ordered' : 'Not purchased yet'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
