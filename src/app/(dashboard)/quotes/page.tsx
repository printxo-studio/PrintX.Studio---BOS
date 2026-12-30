'use client';

import { useLiveRefresh } from '@/lib/live';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FileText,
  Plus,
  ArrowRight,
  Printer,
  Copy,
  CheckCircle,
  ExternalLink,
  DollarSign,
  TrendingUp,
  Clock,
  Edit2,
  Trash2,
  List,
  FolderOpen,
} from 'lucide-react';
import { DataTable, Column } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { KPICard } from '@/components/ui/KPICard';
import { Modal } from '@/components/ui/Modal';
import GlideSelect from '@/components/ui/GlideSelect';
import HoldButton from '@/components/ui/HoldButton';
import { FolderDeck, FolderGroup } from '@/components/ui/FolderDeck';
import { formatCurrency } from '@/lib/calculations';
import { DATE_RANGE_OPTIONS, matchesDateRange } from '@/lib/dateFilters';

const QUOTE_STATUSES = ['ALL', 'DRAFT', 'SENT', 'VIEWED', 'ACCEPTED', 'REJECTED', 'CONVERTED'];

export default function QuotesListPage() {
  const router = useRouter();
  const [quotes, setQuotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateRange, setDateRange] = useState('ALL');
  const [marginFilter, setMarginFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'folder'>('table');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editQuoteForm, setEditQuoteForm] = useState<any>({});

  const fetchQuotes = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/quotes', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setQuotes(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuotes();
  }, []);

  // Keep all KPI cards, tables, and operational statuses live
  useLiveRefresh(() => {
    void fetchQuotes();
  }, { intervalMs: 15000, refreshOnFocus: true });

  const handleDuplicate = async (quoteId: string) => {
    try {
      const res = await fetch(`/api/quotes/${quoteId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'DUPLICATE' }),
      });
      if (res.ok) {
        const duplicated = await res.json();
        router.push(`/quotes/${duplicated.id}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleConvert = async (quoteId: string) => {
    if (!confirm('Convert this accepted quotation into an active manufacturing order?')) return;
    try {
      const res = await fetch(`/api/quotes/${quoteId}/convert`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        router.push(`/orders/${data.order.id}`);
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to convert');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenEditQuote = (quote: any) => {
    setEditQuoteForm({
      id: quote.id,
      quoteNumber: quote.quoteNumber,
      status: quote.status || 'DRAFT',
      notes: quote.notes || '',
      validUntil: quote.validUntil ? new Date(quote.validUntil).toISOString().split('T')[0] : '',
      paymentTerms: quote.paymentTerms || '',
      deliveryEstimate: quote.deliveryEstimate || '',
    });
    setIsEditModalOpen(true);
  };

  const handleUpdateQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`/api/quotes/${editQuoteForm.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editQuoteForm),
      });
      if (res.ok) {
        setIsEditModalOpen(false);
        fetchQuotes();
      } else {
        alert('Failed to update quote');
      }
    } catch (err) {
      console.error(err);
      alert('Error updating quote');
    }
  };

  const performDeleteQuote = async (id: string) => {
    try {
      const res = await fetch(`/api/quotes/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchQuotes();
      } else {
        alert('Failed to delete quotation');
      }
    } catch (err) {
      console.error(err);
      alert('Error deleting quotation');
    }
  };

  const handleDeleteQuote = async (id: string, quoteNumber: string) => {
    if (!confirm(`Are you sure you want to delete quotation "${quoteNumber}"? This cannot be undone.`)) return;
    await performDeleteQuote(id);
  };

  // Metrics
  const totalQuoteValue = quotes.filter((q) => q.status !== 'REJECTED' && q.status !== 'EXPIRED').reduce((sum, q) => sum + (q.grandTotal || 0), 0);
  const acceptedQuotes = quotes.filter((q) => q.status === 'ACCEPTED' || q.status === 'CONVERTED');
  const acceptedValue = acceptedQuotes.reduce((sum, q) => sum + q.grandTotal, 0);
  const conversionRate = quotes.length > 0 ? Math.round((acceptedQuotes.length / quotes.length) * 100) : 0;

  const filteredQuotes = quotes.filter((q) => {
    const matchStatus = statusFilter === 'ALL' || q.status === statusFilter;
    const matchDate = matchesDateRange(q.date || q.createdAt, dateRange);
    const margin = Number(q.marginPercent || 0);
    const matchMargin =
      marginFilter === 'ALL' ||
      (marginFilter === 'HIGH' && margin >= 40) ||
      (marginFilter === 'STANDARD' && margin >= 20 && margin < 40) ||
      (marginFilter === 'LOW' && margin < 20);
    return matchStatus && matchDate && matchMargin;
  });

  const columns: Column<any>[] = [
    {
      key: 'quoteNumber',
      header: 'Quote Number',
      render: (item) => (
        <Link
          href={`/quotes/${item.id}`}
          style={{ fontWeight: 700, color: 'var(--accent-red)', textDecoration: 'none' }}
        >
          {item.quoteNumber}
        </Link>
      ),
      sortable: true,
      width: '130px',
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (item) => (
        <div>
          <Link
            href={`/customers/${item.customerId}`}
            style={{ fontWeight: 600, color: 'var(--text-primary)', textDecoration: 'none' }}
          >
            {item.customer?.name}
          </Link>
          {item.customer?.company && (
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.customer.company}</div>
          )}
        </div>
      ),
      sortable: true,
    },
    {
      key: 'date',
      header: 'Date & Validity',
      render: (item) => (
        <div style={{ fontSize: 11.5 }}>
          <div>Issued: {new Date(item.date).toLocaleDateString()}</div>
          <div style={{ color: 'var(--text-muted)' }}>
            Valid: {new Date(item.validUntil).toLocaleDateString()}
          </div>
        </div>
      ),
      sortable: true,
    },
    {
      key: 'itemsCount',
      header: 'Line Items',
      render: (item) => (
        <span style={{ fontSize: 12 }}>
          {item.items?.length || 0} item{(item.items?.length || 0) === 1 ? '' : 's'}
        </span>
      ),
      width: '90px',
    },
    {
      key: 'grandTotal',
      header: 'Quote Amount',
      render: (item) => (
        <div>
          <div style={{ fontWeight: 700, fontFamily: 'monospace' }}>
            {formatCurrency(item.grandTotal)}
          </div>
          <div style={{ fontSize: 10.5, color: 'var(--status-success)' }}>
            {item.marginPercent}% est. margin
          </div>
        </div>
      ),
      sortable: true,
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => <StatusBadge status={item.status} />,
      sortable: true,
      width: '110px',
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (item) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {item.status !== 'CONVERTED' && (
            <button
              onClick={() => handleConvert(item.id)}
              className="btn btn-primary btn-sm"
              style={{ fontSize: 11, padding: '3px 8px' }}
              title="Convert Accepted Quote to Manufacturing Order"
            >
              Convert to Order →
            </button>
          )}
          <button
            onClick={() => handleDuplicate(item.id)}
            className="btn btn-secondary btn-sm"
            style={{ padding: '4px 6px' }}
            title="Duplicate Quote"
          >
            <Copy size={13} />
          </button>
          <Link
            href={`/quotes/${item.id}/print`}
            target="_blank"
            className="btn btn-secondary btn-sm"
            style={{ padding: '4px 6px' }}
            title="Print / Download PDF"
          >
            <Printer size={13} />
          </Link>
          <button
            onClick={() => handleOpenEditQuote(item)}
            className="btn btn-secondary btn-sm"
            style={{ padding: '4px 6px', color: 'var(--text-secondary)' }}
            title="Edit Quote"
          >
            <Edit2 size={13} />
          </button>
          <HoldButton
            size="xs"
            holdTime={1100}
            doneLabel="Deleted"
            title="Hold to delete quote"
            icon={<Trash2 size={12} />}
            onHold={() => performDeleteQuote(item.id)}
          >
            Del
          </HoldButton>
        </div>
      ),
    },
  ];

  return (
    <div>
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <FileText size={22} color="var(--accent-red)" /> Quotation Engine
          </h1>
          <p className="page-subtitle">
            3D Print Cost Estimator &bull; Formal PDF Proposals &bull; Instant Order Conversion
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="pill-group">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`pill-btn ${viewMode === 'table' ? 'active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <List size={13} /> Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('folder')}
              className={`pill-btn ${viewMode === 'folder' ? 'active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <FolderOpen size={13} /> Folders
            </button>
          </div>
          <Link href="/quotes/new" className="btn btn-primary btn-sm">
            <Plus size={15} /> Create Quotation
          </Link>
        </div>
      </div>

      {/* COMMERCIAL CONVERSION FUNNEL HERO */}
      <div className="dashboard-grid-analytics" style={{ marginBottom: 22 }}>
        {/* Funnel Stage Bars */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Quotation Conversion Funnel</h3>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                Click any stage bar to filter proposals
              </p>
            </div>
            <span className="badge badge-neutral">{quotes.length} Total</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              { key: 'DRAFT', label: 'Drafts', color: '#6E6D73' },
              { key: 'SENT', label: 'Sent to Client', color: '#2563EB' },
              { key: 'ACCEPTED', label: 'Accepted', color: '#059669' },
              { key: 'CONVERTED', label: 'Converted to Order', color: '#DC143C' },
            ].map((stage) => {
              const list = quotes.filter((q) => q.status === stage.key);
              const val = list.reduce((s, q) => s + q.grandTotal, 0);
              const widthPct = quotes.length > 0 ? Math.max(6, Math.round((list.length / quotes.length) * 100)) : 0;
              const active = statusFilter === stage.key;

              return (
                <div
                  key={stage.key}
                  onClick={() => setStatusFilter(active ? 'ALL' : stage.key)}
                  style={{
                    cursor: 'pointer',
                    padding: '8px 12px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: active ? 'var(--accent-red-subtle)' : 'var(--bg-surface-elevated)',
                    border: active ? '1px solid var(--accent-red)' : '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      {stage.label} ({list.length})
                    </span>
                    <span style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>{formatCurrency(val)}</span>
                  </div>
                  <div style={{ height: 7, borderRadius: 999, backgroundColor: 'var(--chart-track)', overflow: 'hidden' }}>
                    <div style={{ width: `${widthPct}%`, height: '100%', backgroundColor: stage.color, borderRadius: 999 }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Conversion Scoreboard */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>Quote Acceptance Rate</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 4 }}>
              <span style={{ fontSize: 34, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em' }}>
                {conversionRate}%
              </span>
              <span className={`badge ${conversionRate >= 40 ? 'badge-success' : 'badge-warning'}`}>
                Target &gt; 40%
              </span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div style={{ padding: '12px 14px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--bg-surface-elevated)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Quoted Pipeline</div>
              <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>
                {formatCurrency(totalQuoteValue)}
              </div>
            </div>
            <div style={{ padding: '12px 14px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--bg-surface-elevated)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Won / Accepted</div>
              <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--status-success)', marginTop: 2 }}>
                {formatCurrency(acceptedValue)}
              </div>
            </div>
          </div>

          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Pending Client Review: <strong style={{ color: 'var(--status-warning)' }}>{quotes.filter((q) => q.status === 'SENT' || q.status === 'DRAFT').length} proposals</strong>
          </div>
        </div>
      </div>

      {/* Filter Tabs + Date & Margin Filters */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div className="tabs-container" style={{ marginBottom: 0 }}>
          {QUOTE_STATUSES.map((status) => (
            <button
              key={status}
              className={`tab-btn ${statusFilter === status ? 'active' : ''}`}
              onClick={() => setStatusFilter(status)}
            >
              {status === 'ALL' ? 'All Quotes' : status}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <GlideSelect
            size="sm"
            value={marginFilter}
            onChange={(val) => setMarginFilter(val)}
            options={[
              { value: 'ALL', label: 'All Margins' },
              { value: 'HIGH', label: 'High (≥40%)' },
              { value: 'STANDARD', label: 'Standard (20-39%)' },
              { value: 'LOW', label: 'Low (<20%)' },
            ]}
            ariaLabel="Filter quotes by margin"
          />
          <GlideSelect
            size="sm"
            value={dateRange}
            onChange={(val) => setDateRange(val)}
            options={DATE_RANGE_OPTIONS}
            ariaLabel="Filter quotes by date"
          />
        </div>
      </div>

      {/* Quotes Table or Folder View */}
      {viewMode === 'folder' ? (
        <FolderDeck
          folderSize={1.22}
          variant="glass"
          emptyMessage="No quotations found for this status filter."
          groups={(() => {
            const statuses = ['DRAFT', 'SENT', 'VIEWED', 'ACCEPTED', 'CONVERTED', 'REJECTED'];
            const activeStatuses = statuses.filter((st) => filteredQuotes.some((q) => q.status === st));
            return activeStatuses.map((st, idx) => {
              const rows = filteredQuotes.filter((q) => q.status === st);
              return {
                id: st,
                label: `${st} (${rows.length})`,
                color: ['#6E6D73', '#2563EB', '#7C3AED', '#059669', '#DC143C', '#D97706'][idx % 6],
                records: rows.map((q) => ({
                  id: q.id,
                  code: q.quoteNumber,
                  title: q.customer?.name || 'Proposal',
                  subtitle: q.customer?.company || `${q.items?.length || 0} line item(s)`,
                  badge: q.status,
                  details: [
                    { label: 'Issued', value: new Date(q.date).toLocaleDateString() },
                    { label: 'Valid Until', value: new Date(q.validUntil).toLocaleDateString() },
                  ],
                  progress: {
                    percent: Math.min(100, Math.max(0, Number(q.marginPercent || 0))),
                    color: Number(q.marginPercent || 0) >= 35 ? '#059669' : '#D97706',
                    label: 'Est. Margin',
                  },
                  metricPrimary: formatCurrency(q.grandTotal),
                  metricSecondary: `${q.items?.length || 0} items`,
                  accent: 'var(--accent-red)',
                  actions: [
                    ...(q.status !== 'CONVERTED'
                      ? [{ label: 'Convert', variant: 'primary' as const, onClick: () => handleConvert(q.id) }]
                      : []),
                    { label: 'PDF', variant: 'secondary' as const, onClick: () => window.open(`/quotes/${q.id}/print`, '_blank') },
                    { label: 'Edit', variant: 'secondary' as const, onClick: () => handleOpenEditQuote(q) },
                  ],
                  onOpen: () => router.push(`/quotes/${q.id}`),
                })),
              } as FolderGroup;
            });
          })()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={filteredQuotes}
          searchPlaceholder="Search quotes by number, customer, company..."
          searchKeys={['quoteNumber', 'customer']}
          pageSize={10}
        />
      )}

      {/* Edit Quote Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={`Edit Quotation: ${editQuoteForm.quoteNumber || ''}`}
      >
        <form onSubmit={handleUpdateQuote} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                Quote Status
              </label>
              <GlideSelect
                value={editQuoteForm.status || 'DRAFT'}
                onChange={(val) => setEditQuoteForm({ ...editQuoteForm, status: val })}
                options={[
                  { value: 'DRAFT', label: 'DRAFT', tag: 'Prep' },
                  { value: 'SENT', label: 'SENT', tag: 'Client' },
                  { value: 'VIEWED', label: 'VIEWED', tag: 'Opened' },
                  { value: 'ACCEPTED', label: 'ACCEPTED', tag: 'Won' },
                  { value: 'REJECTED', label: 'REJECTED', tag: 'Lost' },
                  { value: 'CONVERTED', label: 'CONVERTED', tag: 'Order' },
                ]}
                fullWidth
                ariaLabel="Quote Status"
              />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                Valid Until
              </label>
              <input
                type="date"
                className="input"
                value={editQuoteForm.validUntil || ''}
                onChange={(e) => setEditQuoteForm({ ...editQuoteForm, validUntil: e.target.value })}
                style={{ width: '100%' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                Payment Terms
              </label>
              <input
                type="text"
                className="input"
                value={editQuoteForm.paymentTerms || ''}
                onChange={(e) => setEditQuoteForm({ ...editQuoteForm, paymentTerms: e.target.value })}
                placeholder="e.g. 50% Advance, 50% on Dispatch"
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                Delivery Estimate
              </label>
              <input
                type="text"
                className="input"
                value={editQuoteForm.deliveryEstimate || ''}
                onChange={(e) => setEditQuoteForm({ ...editQuoteForm, deliveryEstimate: e.target.value })}
                placeholder="e.g. 3-5 Working Days"
                style={{ width: '100%' }}
              />
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
              Notes / Terms
            </label>
            <textarea
              className="input"
              rows={3}
              value={editQuoteForm.notes || ''}
              onChange={(e) => setEditQuoteForm({ ...editQuoteForm, notes: e.target.value })}
              style={{ width: '100%', resize: 'vertical' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setIsEditModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Save Changes
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
