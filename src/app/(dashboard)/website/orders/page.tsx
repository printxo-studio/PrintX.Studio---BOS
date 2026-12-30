'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ShoppingCart,
  Search,
  RefreshCw,
  Eye,
  ExternalLink,
  CheckCircle2,
} from 'lucide-react';
import { KPICard } from '@/components/ui/KPICard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import GlideSelect from '@/components/ui/GlideSelect';
import { formatCurrency } from '@/lib/calculations';

export default function WebsiteOrdersPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [editStatus, setEditStatus] = useState('');
  const [editShippingStatus, setEditShippingStatus] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/website/orders');
      if (res.ok) {
        const d = await res.json();
        setOrders(d.orders || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.overallStatus !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !o.orderNumber?.toLowerCase().includes(q) &&
          !o.customer?.name?.toLowerCase().includes(q) &&
          !o.customer?.email?.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [orders, search, statusFilter]);

  const openOrder = (o: any) => {
    setSelectedOrder(o);
    setEditStatus(o.overallStatus);
    setEditShippingStatus(o.shippingStatus);
    setEditNotes(o.notes || '');
  };

  const saveOrderUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/website/orders/${selectedOrder.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          overallStatus: editStatus,
          shippingStatus: editShippingStatus,
          notes: editNotes,
        }),
      });
      if (res.ok) {
        setSelectedOrder(null);
        fetchOrders();
        showToast('Order updated & synced.');
      }
    } finally {
      setSaving(false);
    }
  };

  const totalPaidRevenue = orders
    .filter((o) => o.overallStatus !== 'CANCELLED' && o.paymentStatus === 'PAID')
    .reduce((s, o) => s + (o.totalAmount || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {toast && (
        <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, backgroundColor: 'var(--bg-tooltip)', color: 'var(--text-tooltip)', padding: '12px 18px', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
          <CheckCircle2 size={16} color="#22c55e" /> {toast}
        </div>
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title"><ShoppingCart size={24} color="var(--accent-red)" /> Website Order Management</h1>
          <p className="page-subtitle">
            Customer-commerce view synced with BOS Manufacturing Orders, Invoices &amp; Shipping (Single Order ID)
          </p>
        </div>
        <button onClick={fetchOrders} className="btn btn-secondary btn-sm">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="kpi-grid" style={{ gap: 12, marginBottom: 0 }}>
        <KPICard label="Total Orders" value={orders.length} icon={ShoppingCart} />
        <KPICard label="Paid Revenue" value={formatCurrency(totalPaidRevenue)} icon={ShoppingCart} accentColor="#059669" />
        <KPICard label="In Production" value={orders.filter((o) => o.productionStatus === 'IN_PROGRESS' || o.overallStatus === 'IN_PRODUCTION').length} icon={ShoppingCart} accentColor="#7C3AED" />
        <KPICard label="Pending Payment" value={orders.filter((o) => o.paymentStatus === 'PENDING' && o.overallStatus !== 'CANCELLED').length} icon={ShoppingCart} accentColor="#D97706" />
      </div>

      <div className="filter-bar-card">
        <div className="filter-bar-top">
          <div className="filter-search-box">
            <Search size={15} color="var(--text-muted)" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by order #, customer name or email..."
              style={{ background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', width: '100%', fontSize: 13 }}
            />
          </div>
          <GlideSelect
            size="sm"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'ALL', label: 'All Statuses' },
              { value: 'CONFIRMED', label: 'Confirmed' },
              { value: 'IN_PRODUCTION', label: 'In Production' },
              { value: 'READY', label: 'Ready' },
              { value: 'DISPATCHED', label: 'Dispatched' },
              { value: 'DELIVERED', label: 'Delivered' },
              { value: 'CANCELLED', label: 'Cancelled' },
            ]}
            ariaLabel="Order status filter"
          />
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Customer</th>
              <th>Date</th>
              <th>Products &amp; Variants</th>
              <th>Pricing / Discount</th>
              <th>Payment</th>
              <th>Production</th>
              <th>Shipping</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={10} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>Loading orders...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={10} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>No orders found.</td></tr>
            ) : (
              filtered.map((o) => (
                <tr key={o.id}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--accent-red)' }}>{o.orderNumber}</td>
                  <td>
                    <Link href={`/website/customers/${o.customerId}`} style={{ fontWeight: 600, color: 'var(--text-primary)', textDecoration: 'none' }}>
                      {o.customer?.name}
                    </Link>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{o.customer?.email || '—'}</div>
                  </td>
                  <td style={{ fontSize: 12 }}>{new Date(o.orderDate).toLocaleDateString('en-IN')}</td>
                  <td style={{ fontSize: 12 }}>
                    {(o.items || []).map((it: any, i: number) => (
                      <div key={i}>
                        <strong>{it.quantity}×</strong> {it.name}
                        <span style={{ color: 'var(--text-muted)' }}>
                          {' '}({[it.selectedMaterial || it.product?.materialName, it.selectedColor].filter(Boolean).join(' • ') || 'Standard'})
                        </span>
                      </div>
                    ))}
                  </td>
                  <td>
                    <div style={{ fontWeight: 700 }}>{formatCurrency(o.totalAmount)}</div>
                    {o.discountTotal > 0 && (
                      <div style={{ fontSize: 11, color: '#059669' }}>-{formatCurrency(o.discountTotal)} {o.couponCode ? `(${o.couponCode})` : ''}</div>
                    )}
                  </td>
                  <td><StatusBadge status={o.paymentStatus} /></td>
                  <td><StatusBadge status={o.productionStatus} /></td>
                  <td><StatusBadge status={o.shipments?.[0]?.status || o.shippingStatus} /></td>
                  <td><StatusBadge status={o.overallStatus} /></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button onClick={() => openOrder(o)} className="btn btn-secondary btn-sm"><Eye size={13} /> Inspect</button>
                      <Link href={`/orders/${o.id}`} className="btn btn-ghost btn-sm" title="Open in Manufacturing Orders"><ExternalLink size={13} /></Link>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={Boolean(selectedOrder)} onClose={() => setSelectedOrder(null)} title={`Order ${selectedOrder?.orderNumber || ''}`} maxWidth="720px">
        {selectedOrder && (
          <form onSubmit={saveOrderUpdate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, padding: 12, borderRadius: 12, backgroundColor: 'var(--bg-surface-elevated)', fontSize: 12.5 }}>
              <div>
                <div><strong>Customer:</strong> {selectedOrder.customer?.name}</div>
                <div><strong>Email:</strong> {selectedOrder.customer?.email || '—'}</div>
                <div><strong>Shipping:</strong> {selectedOrder.shippingAddress || '—'}</div>
                {selectedOrder.quote && (
                  <div><strong>Quote Ref:</strong> <Link href="/website/quotes" style={{ color: 'var(--accent-red)' }}>{selectedOrder.quote.quoteNumber}</Link></div>
                )}
              </div>
              <div>
                <div><strong>Subtotal:</strong> {formatCurrency(selectedOrder.subtotal)}</div>
                <div><strong>Discount:</strong> -{formatCurrency(selectedOrder.discountTotal)} {selectedOrder.couponCode ? `(${selectedOrder.couponCode})` : ''}</div>
                <div><strong>Tax + Shipping:</strong> {formatCurrency((selectedOrder.taxAmount || 0) + (selectedOrder.shippingCost || 0))}</div>
                <div style={{ fontSize: 15, fontWeight: 700, marginTop: 4 }}>Total: {formatCurrency(selectedOrder.totalAmount)}</div>
              </div>
            </div>

            {selectedOrder.customerNotes && (
              <div style={{ padding: 10, borderRadius: 10, backgroundColor: 'var(--status-info-bg)', fontSize: 12 }}>
                <strong>Customer Notes:</strong> {selectedOrder.customerNotes}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Order Status</label>
                <select className="form-control" value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
                  <option value="CONFIRMED">CONFIRMED</option>
                  <option value="IN_PRODUCTION">IN_PRODUCTION</option>
                  <option value="READY">READY</option>
                  <option value="DISPATCHED">DISPATCHED</option>
                  <option value="DELIVERED">DELIVERED</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Shipping Status</label>
                <select className="form-control" value={editShippingStatus} onChange={(e) => setEditShippingStatus(e.target.value)}>
                  <option value="PENDING">PENDING</option>
                  <option value="PACKED">PACKED</option>
                  <option value="SHIPPED">SHIPPED</option>
                  <option value="IN_TRANSIT">IN_TRANSIT</option>
                  <option value="DELIVERED">DELIVERED</option>
                </select>
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Internal Notes</label>
              <textarea className="form-control" rows={2} value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Link href={`/orders/${selectedOrder.id}`} className="btn btn-secondary btn-sm">
                Open Manufacturing Order <ExternalLink size={13} />
              </Link>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={() => setSelectedOrder(null)} className="btn btn-secondary">Close</button>
                <button type="submit" disabled={saving} className="btn btn-primary">{saving ? 'Saving...' : 'Update Order'}</button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
