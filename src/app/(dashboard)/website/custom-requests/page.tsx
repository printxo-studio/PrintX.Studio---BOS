'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  UploadCloud,
  Download,
  RefreshCw,
  FileSpreadsheet,
  ShoppingBag,
  Eye,
  CheckCircle2,
  Box,
} from 'lucide-react';
import { KPICard } from '@/components/ui/KPICard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { formatCurrency } from '@/lib/calculations';

export default function WebsiteCustomRequestsPage() {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any>(null);
  const [quotedAmount, setQuotedAmount] = useState('');
  const [estimatedCost, setEstimatedCost] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [status, setStatus] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/website/custom-requests');
      if (res.ok) {
        const d = await res.json();
        setRequests(d.requests || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const openDetail = (r: any) => {
    setSelected(r);
    setStatus(r.status);
    setInternalNotes(r.internalNotes || '');
    setQuotedAmount(String(r.quote?.grandTotal || r.estimatedPrice || r.targetBudget || 1499));
    setEstimatedCost(String(r.quote?.estimatedCost || Math.round((r.targetBudget || 1499) * 0.45)));
  };

  const handleUpdateStatus = async () => {
    if (!selected) return;
    const res = await fetch(`/api/website/custom-requests/${selected.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, internalNotes, estimatedPrice: Number(quotedAmount) || 0 }),
    });
    if (res.ok) {
      const d = await res.json();
      setSelected(d.request);
      fetchRequests();
      showToast('Custom request updated.');
    }
  };

  const handleCreateQuote = async (sendImmediately: boolean) => {
    if (!selected) return;
    const res = await fetch(`/api/website/custom-requests/${selected.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'CREATE_QUOTE',
        quotedAmount: Number(quotedAmount) || 1499,
        estimatedCost: Number(estimatedCost) || 600,
        sendImmediately,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setSelected(d.request);
      fetchRequests();
      showToast(`Quotation ${d.quote?.quoteNumber || ''} linked!`);
    } else {
      alert(d.error || 'Failed to create quote');
    }
  };

  const handleConvertToOrder = async () => {
    if (!selected) return;
    const res = await fetch(`/api/website/custom-requests/${selected.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'CONVERT_TO_ORDER' }),
    });
    const d = await res.json();
    if (res.ok) {
      setSelected(d.request);
      fetchRequests();
      showToast(`Converted to Order ${d.order?.orderNumber}!`);
    } else {
      alert(d.error || 'Failed to convert to order');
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
          <h1 className="page-title"><UploadCloud size={24} color="var(--accent-red)" /> Custom Models &amp; Print Requests</h1>
          <p className="page-subtitle">Uploaded 3D CAD models, model-free design requests, original file downloads, quotes &amp; order conversion</p>
        </div>
        <button onClick={fetchRequests} className="btn btn-secondary btn-sm">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="kpi-grid" style={{ gap: 12, marginBottom: 0 }}>
        <KPICard label="Total Requests" value={requests.length} icon={UploadCloud} />
        <KPICard label="With 3D Model" value={requests.filter((r) => r.hasModel).length} icon={Box} accentColor="#2563EB" />
        <KPICard label="Model-Free Requests" value={requests.filter((r) => !r.hasModel).length} icon={FileSpreadsheet} accentColor="#7C3AED" />
        <KPICard label="Converted to Orders" value={requests.filter((r) => Boolean(r.orderId)).length} icon={ShoppingBag} accentColor="#059669" />
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Request ID</th>
              <th>Customer</th>
              <th>Project &amp; Specs</th>
              <th>Uploaded Files</th>
              <th>Qty / Budget</th>
              <th>Quote / Order</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>Loading custom print requests...</td></tr>
            ) : requests.length === 0 ? (
              <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>No custom print requests submitted yet.</td></tr>
            ) : (
              requests.map((r) => (
                <tr key={r.id}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--accent-red)' }}>{r.requestNumber}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{r.customer?.name || r.guestName || 'Guest'}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{r.customer?.email || r.guestEmail || '—'}</div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{r.projectTitle}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {r.preferredMaterial} &bull; {r.preferredColor || 'Default'} {r.multicolourRequired ? '• Multicolour' : ''}
                    </div>
                  </td>
                  <td style={{ fontSize: 11.5 }}>
                    {(r.files || []).length === 0 ? (
                      <span className="badge badge-purple">No 3D Model (Design Request)</span>
                    ) : (
                      r.files.map((f: any) => (
                        <div key={f.id} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                          <span>{f.filename} ({f.fileFormat.toUpperCase()})</span>
                          <a href={`/api/website/custom-requests/files/${f.id}`} className="btn btn-ghost btn-sm" style={{ padding: '2px 6px' }} title="Download Original File">
                            <Download size={12} />
                          </a>
                        </div>
                      ))
                    )}
                  </td>
                  <td>
                    <div>{r.quantity} units</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {r.estimatedPrice ? formatCurrency(r.estimatedPrice) : r.targetBudget ? `Target ${formatCurrency(r.targetBudget)}` : '—'}
                    </div>
                  </td>
                  <td style={{ fontSize: 12 }}>
                    {r.quote ? <div>Quote: <strong>{r.quote.quoteNumber}</strong></div> : <span style={{ color: 'var(--text-muted)' }}>No quote</span>}
                    {r.order && <div>Order: <Link href={`/orders/${r.order.id}`} style={{ color: 'var(--accent-red)', fontWeight: 700 }}>{r.order.orderNumber}</Link></div>}
                  </td>
                  <td><StatusBadge status={r.status} /></td>
                  <td>
                    <button onClick={() => openDetail(r)} className="btn btn-secondary btn-sm"><Eye size={13} /> Manage</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={Boolean(selected)} onClose={() => setSelected(null)} title={`Custom Request ${selected?.requestNumber || ''}`} maxWidth="740px">
        {selected && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ padding: 14, borderRadius: 12, backgroundColor: 'var(--bg-surface-elevated)', fontSize: 12.5, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <div><strong>Title:</strong> {selected.projectTitle}</div>
                <div><strong>Customer:</strong> {selected.customer?.name || selected.guestName} ({selected.customer?.email || selected.guestEmail})</div>
                <div><strong>Phone:</strong> {selected.customer?.phone || selected.guestPhone || '—'}</div>
                <div><strong>Dimensions:</strong> {selected.dimensions || 'Auto from model / unspecified'}</div>
              </div>
              <div>
                <div><strong>Material:</strong> {selected.preferredMaterial}</div>
                <div><strong>Colour:</strong> {selected.preferredColor || 'Default'} {selected.multicolourRequired ? '(Multicolour)' : ''}</div>
                <div><strong>Finish &amp; Qty:</strong> {selected.finish || 'Standard'} &bull; {selected.quantity} unit(s)</div>
                <div><strong>Mode:</strong> {selected.hasModel ? '3D Model Uploaded' : 'Model-Free Custom Design Request'}</div>
              </div>
            </div>

            <div style={{ fontSize: 12.5 }}>
              <strong>Customer Instructions:</strong>
              <p style={{ marginTop: 4, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>{selected.description}</p>
            </div>

            {(selected.files || []).length > 0 && (
              <div>
                <strong style={{ fontSize: 12 }}>Original Uploaded Files ({selected.files.length})</strong>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
                  {selected.files.map((f: any) => (
                    <div key={f.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', borderRadius: 10, backgroundColor: 'var(--bg-surface-elevated)' }}>
                      <div>
                        <div style={{ fontWeight: 600 }}>{f.filename}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {f.fileFormat.toUpperCase()} &bull; {Math.round((f.fileSize || 0) / 1024)} KB {f.estimatedVolumeCm3 ? `• ${f.estimatedVolumeCm3} cm³` : ''}
                        </div>
                      </div>
                      <a href={`/api/website/custom-requests/files/${f.id}`} className="btn btn-secondary btn-sm">
                        <Download size={13} /> Download Original
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Status</label>
                <select className="form-control" value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="SUBMITTED">SUBMITTED</option>
                  <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                  <option value="QUOTE_SENT">QUOTE_SENT</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="REJECTED">REJECTED</option>
                  <option value="IN_PRODUCTION">IN_PRODUCTION</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Quoted Amount (₹)</label>
                <input className="form-control" type="number" value={quotedAmount} onChange={(e) => setQuotedAmount(e.target.value)} />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Est. Cost (₹)</label>
                <input className="form-control" type="number" value={estimatedCost} onChange={(e) => setEstimatedCost(e.target.value)} />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Internal Notes</label>
              <textarea className="form-control" rows={2} value={internalNotes} onChange={(e) => setInternalNotes(e.target.value)} />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                {!selected.quoteId && (
                  <button type="button" onClick={() => handleCreateQuote(true)} className="btn btn-primary btn-sm">
                    <FileSpreadsheet size={14} /> Create &amp; Send Quote
                  </button>
                )}
                {!selected.orderId && (
                  <button type="button" onClick={handleConvertToOrder} className="btn btn-secondary btn-sm">
                    <ShoppingBag size={14} /> Convert to Order
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={() => setSelected(null)} className="btn btn-secondary btn-sm">Close</button>
                <button type="button" onClick={handleUpdateStatus} className="btn btn-primary btn-sm">Save Status &amp; Notes</button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
