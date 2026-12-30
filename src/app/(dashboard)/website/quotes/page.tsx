'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Check,
  X,
  ShoppingBag,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { KPICard } from '@/components/ui/KPICard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { formatCurrency } from '@/lib/calculations';

export default function WebsiteQuotesPage() {
  const [quotes, setQuotes] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [unlinkedRequests, setUnlinkedRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    customerId: '',
    customRequestId: '',
    itemName: '',
    itemDescription: '',
    material: 'PLA',
    quantity: 1,
    grandTotal: 1499,
    estimatedCost: 600,
    deliveryEstimate: '3-5 Working Days',
    status: 'SENT',
    notes: '',
  });

  const [editQuote, setEditQuote] = useState<any>(null);
  const [editTotal, setEditTotal] = useState('');
  const [editCost, setEditCost] = useState('');
  const [editStatus, setEditStatus] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/website/quotes');
      if (res.ok) {
        const d = await res.json();
        setQuotes(d.quotes || []);
        setCustomers(d.customers || []);
        setUnlinkedRequests(d.unlinkedRequests || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/website/quotes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const d = await res.json();
    if (!res.ok) {
      alert(d.error || 'Failed to create quote');
      return;
    }
    setCreateOpen(false);
    fetchData();
    showToast(`Quotation ${d.quote.quoteNumber} created.`);
  };

  const quickStatus = async (q: any, status: string) => {
    const res = await fetch(`/api/website/quotes/${q.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      fetchData();
      showToast(`Quote ${q.quoteNumber} marked ${status}.`);
    }
  };

  const convertToOrder = async (q: any) => {
    const res = await fetch(`/api/quotes/${q.id}/convert`, { method: 'POST' });
    const d = await res.json();
    if (!res.ok) {
      alert(d.error || 'Conversion failed');
      return;
    }
    fetchData();
    showToast(`Converted to Order ${d.order?.orderNumber}!`);
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editQuote) return;
    const res = await fetch(`/api/website/quotes/${editQuote.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grandTotal: Number(editTotal),
        estimatedCost: Number(editCost),
        status: editStatus,
        notes: editNotes,
      }),
    });
    if (res.ok) {
      setEditQuote(null);
      fetchData();
      showToast('Quote updated.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {toast && (
        <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, backgroundColor: 'var(--bg-tooltip)', color: 'var(--text-tooltip)', padding: '12px 18px', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
          <CheckCircle2 size={16} color="#22c55e" /> {toast}
        </div>
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title"><FileSpreadsheet size={24} color="var(--accent-red)" /> Website Quotation Management</h1>
          <p className="page-subtitle">Synced with BOS Quotations &amp; Custom Print Requests (Single Quotation Record)</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={fetchData} className="btn btn-secondary btn-sm">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button
            onClick={() => {
              setForm({
                customerId: customers[0]?.id || '',
                customRequestId: '',
                itemName: '',
                itemDescription: '',
                material: 'PLA',
                quantity: 1,
                grandTotal: 1499,
                estimatedCost: 600,
                deliveryEstimate: '3-5 Working Days',
                status: 'SENT',
                notes: '',
              });
              setCreateOpen(true);
            }}
            className="btn btn-primary btn-sm"
          >
            <Plus size={14} /> Create Quotation
          </button>
        </div>
      </div>

      <div className="kpi-grid" style={{ gap: 12, marginBottom: 0 }}>
        <KPICard label="Total Quotations" value={quotes.length} icon={FileSpreadsheet} />
        <KPICard label="Pending / Sent" value={quotes.filter((q) => ['DRAFT', 'SENT', 'VIEWED', 'NEGOTIATION'].includes(q.status)).length} icon={FileSpreadsheet} accentColor="#D97706" />
        <KPICard label="Accepted / Converted" value={quotes.filter((q) => ['ACCEPTED', 'CONVERTED'].includes(q.status)).length} icon={Check} accentColor="#059669" />
        <KPICard label="Total Quoted Value" value={formatCurrency(quotes.reduce((s, q) => s + (q.grandTotal || 0), 0))} icon={FileSpreadsheet} accentColor="#DC143C" />
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Quote ID</th>
              <th>Customer</th>
              <th>Request / Model</th>
              <th>Material &amp; Qty</th>
              <th>Est. Cost</th>
              <th>Quoted Amount</th>
              <th>Expiry</th>
              <th>Status</th>
              <th>Linked Order</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={10} style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>Loading quotations...</td></tr>
            ) : quotes.length === 0 ? (
              <tr><td colSpan={10} style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>No quotations yet.</td></tr>
            ) : (
              quotes.map((q) => (
                <tr key={q.id}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--accent-red)' }}>{q.quoteNumber}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{q.customer?.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{q.customer?.email || '—'}</div>
                  </td>
                  <td style={{ fontSize: 12 }}>
                    {q.customPrintRequest ? (
                      <div>
                        <strong>{q.customPrintRequest.requestNumber}</strong>
                        <div style={{ color: 'var(--text-muted)' }}>{q.customPrintRequest.projectTitle}</div>
                      </div>
                    ) : (
                      q.items?.[0]?.name || 'Custom Quote'
                    )}
                  </td>
                  <td style={{ fontSize: 12 }}>
                    {q.items?.[0]?.material || 'PLA'} &bull; {q.items?.reduce((s: number, i: any) => s + i.quantity, 0) || 1} units
                  </td>
                  <td>{formatCurrency(q.estimatedCost || 0)}</td>
                  <td style={{ fontWeight: 700 }}>{formatCurrency(q.grandTotal || 0)}</td>
                  <td style={{ fontSize: 12 }}>{new Date(q.validUntil).toLocaleDateString('en-IN')}</td>
                  <td><StatusBadge status={q.status} /></td>
                  <td>
                    {q.orders?.[0] ? (
                      <Link href={`/orders/${q.orders[0].id}`} style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--accent-red)' }}>
                        {q.orders[0].orderNumber}
                      </Link>
                    ) : '—'}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      <button
                        onClick={() => {
                          setEditQuote(q);
                          setEditTotal(String(q.grandTotal || 0));
                          setEditCost(String(q.estimatedCost || 0));
                          setEditStatus(q.status);
                          setEditNotes(q.notes || '');
                        }}
                        className="btn btn-secondary btn-sm"
                      >
                        Edit
                      </button>
                      {!['ACCEPTED', 'CONVERTED'].includes(q.status) && (
                        <button onClick={() => quickStatus(q, 'ACCEPTED')} className="btn btn-primary btn-sm" title="Approve">
                          <Check size={13} />
                        </button>
                      )}
                      {q.status !== 'REJECTED' && q.status !== 'CONVERTED' && (
                        <button onClick={() => quickStatus(q, 'REJECTED')} className="btn btn-danger btn-sm" title="Reject">
                          <X size={13} />
                        </button>
                      )}
                      {q.status !== 'CONVERTED' && (!q.orders || q.orders.length === 0) && (
                        <button onClick={() => convertToOrder(q)} className="btn btn-secondary btn-sm" title="Convert to Order">
                          <ShoppingBag size={13} /> Order
                        </button>
                      )}
                      <Link href={`/quotes/${q.id}`} className="btn btn-ghost btn-sm" title="Open in BOS Quotes"><ExternalLink size={13} /></Link>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Website Quotation">
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Customer *</label>
            <select className="form-control" required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
              <option value="">Select Customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.email || c.customerCode})</option>
              ))}
            </select>
          </div>
          {unlinkedRequests.length > 0 && (
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Link Custom Request (optional)</label>
              <select className="form-control" value={form.customRequestId} onChange={(e) => {
                const req = unlinkedRequests.find((r) => r.id === e.target.value);
                setForm({
                  ...form,
                  customRequestId: e.target.value,
                  ...(req && {
                    customerId: req.customerId || form.customerId,
                    itemName: req.projectTitle,
                    material: req.preferredMaterial,
                    quantity: req.quantity,
                    grandTotal: req.targetBudget || form.grandTotal,
                  }),
                });
              }}>
                <option value="">None</option>
                {unlinkedRequests.map((r) => (
                  <option key={r.id} value={r.id}>{r.requestNumber} — {r.projectTitle}</option>
                ))}
              </select>
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Item / Project Name *</label>
              <input className="form-control" required value={form.itemName} onChange={(e) => setForm({ ...form, itemName: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Material</label>
              <input className="form-control" value={form.material} onChange={(e) => setForm({ ...form, material: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Quantity</label>
              <input className="form-control" type="number" min={1} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Quoted Amount (₹)</label>
              <input className="form-control" type="number" required value={form.grandTotal} onChange={(e) => setForm({ ...form, grandTotal: Number(e.target.value) })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Est. Production Cost (₹)</label>
              <input className="form-control" type="number" value={form.estimatedCost} onChange={(e) => setForm({ ...form, estimatedCost: Number(e.target.value) })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Initial Status</label>
              <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="DRAFT">DRAFT</option>
                <option value="SENT">SENT</option>
              </select>
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Notes</label>
            <textarea className="form-control" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" onClick={() => setCreateOpen(false)} className="btn btn-secondary">Cancel</button>
            <button type="submit" className="btn btn-primary">Create Quote</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(editQuote)} onClose={() => setEditQuote(null)} title={`Edit Quote ${editQuote?.quoteNumber || ''}`}>
        {editQuote && (
          <form onSubmit={saveEdit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Quoted Amount (₹)</label>
                <input className="form-control" type="number" value={editTotal} onChange={(e) => setEditTotal(e.target.value)} />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Est. Cost (₹)</label>
                <input className="form-control" type="number" value={editCost} onChange={(e) => setEditCost(e.target.value)} />
              </div>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Status</label>
              <select className="form-control" value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
                <option value="DRAFT">DRAFT</option>
                <option value="SENT">SENT</option>
                <option value="ACCEPTED">ACCEPTED</option>
                <option value="REJECTED">REJECTED</option>
                <option value="EXPIRED">EXPIRED</option>
                <option value="CONVERTED">CONVERTED</option>
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Notes</label>
              <textarea className="form-control" rows={2} value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" onClick={() => setEditQuote(null)} className="btn btn-secondary">Cancel</button>
              <button type="submit" className="btn btn-primary">Save Quote</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
