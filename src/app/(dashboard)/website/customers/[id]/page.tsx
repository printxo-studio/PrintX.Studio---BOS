'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  User,
  Heart,
  ShoppingBag,
  FileSpreadsheet,
  UploadCloud,
  CreditCard,
  Truck,
  Star,
  Activity,
  RefreshCw,
} from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatCurrency } from '@/lib/calculations';

export default function WebsiteCustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const [customer, setCustomer] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'overview' | 'orders' | 'wishlist' | 'custom' | 'activity'>('overview');

  useEffect(() => {
    fetch(`/api/website/customers/${params.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.customer) setCustomer(d.customer);
      })
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) {
    return (
      <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
        <RefreshCw size={22} className="animate-spin" style={{ margin: '0 auto 10px' }} />
        Loading customer profile...
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 40 }}>
        <h2>Customer Not Found</h2>
        <Link href="/website/customers" className="btn btn-primary btn-sm" style={{ marginTop: 12 }}>
          Back to Website Customers
        </Link>
      </div>
    );
  }

  const totalSpend = (customer.orders || [])
    .filter((o: any) => o.overallStatus !== 'CANCELLED' && o.paymentStatus === 'PAID')
    .reduce((s: number, o: any) => s + (o.totalAmount || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="page-header">
        <div>
          <Link href="/website/customers" className="btn btn-ghost btn-sm" style={{ marginBottom: 8 }}>
            <ArrowLeft size={14} /> Back to Customers
          </Link>
          <h1 className="page-title">
            <User size={24} color="var(--accent-red)" /> {customer.name}
          </h1>
          <p className="page-subtitle">
            {customer.customerCode} &bull; {customer.email || 'No email'} &bull; Registered {new Date(customer.createdAt).toLocaleDateString('en-IN')}
          </p>
        </div>
        <StatusBadge status={customer.isDeactivated ? 'INACTIVE' : customer.status} />
      </div>

      {/* Tabs */}
      <div className="pill-group" style={{ alignSelf: 'flex-start' }}>
        {[
          { id: 'overview', label: 'Profile & Summary' },
          { id: 'orders', label: `Orders & Payments (${customer.orders?.length || 0})` },
          { id: 'wishlist', label: `Wishlist (${customer.wishlistItems?.length || 0})` },
          { id: 'custom', label: `Custom Models & Quotes (${(customer.customPrintRequests?.length || 0) + (customer.quotes?.length || 0)})` },
          { id: 'activity', label: `Activity & Reviews (${(customer.activities?.length || 0) + (customer.reviews?.length || 0)})` },
        ].map((t) => (
          <button key={t.id} onClick={() => setTab(t.id as any)} className={`pill-btn ${tab === t.id ? 'active' : ''}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
          <div className="card">
            <div className="card-header"><h3 className="card-title">Customer Profile</h3></div>
            <div style={{ display: 'grid', gap: 8, fontSize: 13 }}>
              <div><strong>Code:</strong> {customer.customerCode}</div>
              <div><strong>Type:</strong> {customer.customerType}</div>
              <div><strong>Email:</strong> {customer.email || '—'}</div>
              <div><strong>Phone:</strong> {customer.phone || '—'}</div>
              <div><strong>Company:</strong> {customer.company || '—'}</div>
              <div><strong>Source:</strong> {customer.source || 'Website'}</div>
              <div><strong>Address:</strong> {[customer.address, customer.city, customer.state, customer.pincode, customer.country].filter(Boolean).join(', ') || '—'}</div>
              <div><strong>Last Activity:</strong> {customer.lastActivityAt ? new Date(customer.lastActivityAt).toLocaleString('en-IN') : '—'}</div>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><h3 className="card-title">Engagement Summary</h3></div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div style={{ padding: 12, borderRadius: 12, backgroundColor: 'var(--bg-surface-elevated)' }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Total Spending</div>
                <div style={{ fontSize: 20, fontWeight: 700 }}>{formatCurrency(totalSpend)}</div>
              </div>
              <div style={{ padding: 12, borderRadius: 12, backgroundColor: 'var(--bg-surface-elevated)' }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Orders</div>
                <div style={{ fontSize: 20, fontWeight: 700 }}>{customer.orders?.length || 0}</div>
              </div>
              <div style={{ padding: 12, borderRadius: 12, backgroundColor: 'var(--bg-surface-elevated)' }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Saved Wishlist</div>
                <div style={{ fontSize: 20, fontWeight: 700 }}>{customer.wishlistItems?.length || 0}</div>
              </div>
              <div style={{ padding: 12, borderRadius: 12, backgroundColor: 'var(--bg-surface-elevated)' }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Custom Requests</div>
                <div style={{ fontSize: 20, fontWeight: 700 }}>{customer.customPrintRequests?.length || 0}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="card">
            <div className="card-header"><h3 className="card-title"><ShoppingBag size={16} /> Order &amp; Shipping History</h3></div>
            <div className="table-container" style={{ boxShadow: 'none' }}>
              <table className="data-table">
                <thead>
                  <tr><th>Order #</th><th>Date</th><th>Items</th><th>Total</th><th>Payment</th><th>Shipping</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {(customer.orders || []).length === 0 ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No orders yet.</td></tr>
                  ) : (
                    customer.orders.map((o: any) => (
                      <tr key={o.id}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 700 }}><Link href={`/orders/${o.id}`} style={{ color: 'var(--accent-red)' }}>{o.orderNumber}</Link></td>
                        <td>{new Date(o.orderDate).toLocaleDateString('en-IN')}</td>
                        <td>{o.items?.map((i: any) => `${i.quantity}x ${i.name}`).join(', ')}</td>
                        <td style={{ fontWeight: 700 }}>{formatCurrency(o.totalAmount)}</td>
                        <td><StatusBadge status={o.paymentStatus} /></td>
                        <td><StatusBadge status={o.shipments?.[0]?.status || o.shippingStatus} /></td>
                        <td><StatusBadge status={o.overallStatus} /></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><h3 className="card-title"><CreditCard size={16} /> Payment History</h3></div>
            <div className="table-container" style={{ boxShadow: 'none' }}>
              <table className="data-table">
                <thead><tr><th>Code</th><th>Date</th><th>Method</th><th>Reference</th><th>Amount</th><th>Status</th></tr></thead>
                <tbody>
                  {(customer.payments || []).length === 0 ? (
                    <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No payment records.</td></tr>
                  ) : (
                    customer.payments.map((p: any) => (
                      <tr key={p.id}>
                        <td style={{ fontFamily: 'monospace' }}>{p.paymentCode}</td>
                        <td>{new Date(p.paymentDate).toLocaleDateString('en-IN')}</td>
                        <td>{p.paymentMethod}</td>
                        <td style={{ fontFamily: 'monospace' }}>{p.referenceNumber || '—'}</td>
                        <td style={{ fontWeight: 700 }}>{formatCurrency(p.amount)}</td>
                        <td><StatusBadge status={p.status} /></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'wishlist' && (
        <div className="card">
          <div className="card-header"><h3 className="card-title"><Heart size={16} color="var(--accent-red)" /> Saved &amp; Wishlisted Products</h3></div>
          {(customer.wishlistItems || []).length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No saved products for this customer.</p>
          ) : (
            <div className="table-container" style={{ boxShadow: 'none' }}>
              <table className="data-table">
                <thead><tr><th>Product</th><th>SKU</th><th>Category</th><th>Material / Colour</th><th>Price</th><th>Stock</th><th>Added</th></tr></thead>
                <tbody>
                  {customer.wishlistItems.map((w: any) => (
                    <tr key={w.id}>
                      <td style={{ fontWeight: 600 }}>{w.product?.name}</td>
                      <td style={{ fontFamily: 'monospace' }}>{w.product?.sku}</td>
                      <td>{w.product?.category}</td>
                      <td>{w.preferredMaterial || w.product?.materialName || '—'} / {w.preferredColor || 'Default'}</td>
                      <td>{formatCurrency(w.product?.sellingPrice || 0)}</td>
                      <td>{w.product?.stockQuantity}</td>
                      <td>{new Date(w.createdAt).toLocaleDateString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'custom' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="card">
            <div className="card-header"><h3 className="card-title"><UploadCloud size={16} /> Custom Model Uploads &amp; Requests</h3></div>
            <div className="table-container" style={{ boxShadow: 'none' }}>
              <table className="data-table">
                <thead><tr><th>Request #</th><th>Project</th><th>Material / Colour</th><th>Files</th><th>Status</th><th>Quote</th></tr></thead>
                <tbody>
                  {(customer.customPrintRequests || []).length === 0 ? (
                    <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No custom requests.</td></tr>
                  ) : (
                    customer.customPrintRequests.map((r: any) => (
                      <tr key={r.id}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{r.requestNumber}</td>
                        <td>{r.projectTitle}</td>
                        <td>{r.preferredMaterial} &bull; {r.preferredColor || 'Default'}</td>
                        <td>{(r.files || []).map((f: any) => f.filename).join(', ') || 'Model-free request'}</td>
                        <td><StatusBadge status={r.status} /></td>
                        <td>{r.quote ? `${r.quote.quoteNumber} (${formatCurrency(r.quote.grandTotal)})` : 'Pending'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><h3 className="card-title"><FileSpreadsheet size={16} /> Quotation History</h3></div>
            <div className="table-container" style={{ boxShadow: 'none' }}>
              <table className="data-table">
                <thead><tr><th>Quote #</th><th>Date</th><th>Valid Until</th><th>Total</th><th>Status</th></tr></thead>
                <tbody>
                  {(customer.quotes || []).length === 0 ? (
                    <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No quotations yet.</td></tr>
                  ) : (
                    customer.quotes.map((q: any) => (
                      <tr key={q.id}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{q.quoteNumber}</td>
                        <td>{new Date(q.date).toLocaleDateString('en-IN')}</td>
                        <td>{new Date(q.validUntil).toLocaleDateString('en-IN')}</td>
                        <td style={{ fontWeight: 700 }}>{formatCurrency(q.grandTotal)}</td>
                        <td><StatusBadge status={q.status} /></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'activity' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="card">
            <div className="card-header"><h3 className="card-title"><Activity size={16} /> Browsing &amp; Cart Activity</h3></div>
            <div className="table-container" style={{ boxShadow: 'none' }}>
              <table className="data-table">
                <thead><tr><th>Event</th><th>Product</th><th>Material / Colour</th><th>Date</th></tr></thead>
                <tbody>
                  {(customer.activities || []).length === 0 ? (
                    <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No activity tracked yet.</td></tr>
                  ) : (
                    customer.activities.map((a: any) => (
                      <tr key={a.id}>
                        <td><StatusBadge status={a.eventType} /></td>
                        <td>{a.product?.name || a.categorySlug || '—'}</td>
                        <td>{[a.material, a.color].filter(Boolean).join(' / ') || '—'}</td>
                        <td>{new Date(a.createdAt).toLocaleString('en-IN')}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><h3 className="card-title"><Star size={16} /> Product Reviews</h3></div>
            {(customer.reviews || []).length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No reviews submitted by this customer.</p>
            ) : (
              customer.reviews.map((rev: any) => (
                <div key={rev.id} style={{ padding: '10px 12px', borderRadius: 10, backgroundColor: 'var(--bg-surface-elevated)', marginBottom: 8 }}>
                  <strong>{rev.product?.name}</strong> &bull; {rev.rating}/5 ★ &bull; <StatusBadge status={rev.isPublished ? 'APPROVED' : rev.status} />
                  <p style={{ marginTop: 4, fontSize: 12.5 }}>{rev.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
