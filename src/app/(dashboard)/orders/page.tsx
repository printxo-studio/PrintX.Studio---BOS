'use client';

import { useLiveRefresh } from '@/lib/live';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShoppingBag,
  Plus,
  ArrowRight,
  Clock,
  CheckCircle,
  Truck,
  Cpu,
  ShieldCheck,
  CreditCard,
  DollarSign,
  AlertTriangle,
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
import { ORDER_STATUSES } from '@/lib/constants';
import { DATE_RANGE_OPTIONS, matchesDateRange } from '@/lib/dateFilters';

export default function OrdersListPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [dateRange, setDateRange] = useState('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'folder'>('table');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editOrderForm, setEditOrderForm] = useState<any>({});

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/orders', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setOrders(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  // Keep all KPI cards, tables, and operational statuses live
  useLiveRefresh(() => {
    void fetchOrders();
  }, { intervalMs: 15000, refreshOnFocus: true });

  const handleOpenEditOrder = (order: any) => {
    setEditOrderForm({
      id: order.id,
      orderNumber: order.orderNumber,
      priority: order.priority || 'MEDIUM',
      overallStatus: order.overallStatus || 'PENDING',
      dueDate: order.dueDate ? new Date(order.dueDate).toISOString().split('T')[0] : '',
      shippingAddress: order.shippingAddress || '',
      notes: order.notes || '',
    });
    setIsEditModalOpen(true);
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`/api/orders/${editOrderForm.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editOrderForm),
      });
      if (res.ok) {
        setIsEditModalOpen(false);
        fetchOrders();
      } else {
        alert('Failed to update order');
      }
    } catch (err) {
      console.error(err);
      alert('Error updating order');
    }
  };

  const performDeleteOrder = async (id: string) => {
    try {
      const res = await fetch(`/api/orders/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchOrders();
      } else {
        alert('Failed to delete order. It may have associated print jobs or invoices.');
      }
    } catch (err) {
      console.error(err);
      alert('Error deleting order');
    }
  };

  const handleDeleteOrder = async (id: string, orderNumber: string) => {
    if (!confirm(`Are you sure you want to delete order "${orderNumber}"? This action cannot be undone.`)) return;
    await performDeleteOrder(id);
  };

  // Commercial & Operations KPIs
  const totalOrderValue = orders.filter((o) => o.overallStatus !== 'CANCELLED').reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const activeOrders = orders.filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.overallStatus));
  const inProduction = orders.filter((o) => o.overallStatus === 'IN_PRODUCTION' || o.productionStatus === 'IN_PROGRESS');
  const pendingQC = orders.filter((o) => !['COMPLETED', 'DELIVERED', 'CANCELLED'].includes(o.overallStatus) && (o.qcStatus === 'PENDING' || o.overallStatus === 'READY'));

  const filteredOrders = orders.filter((o) => {
    const matchStatus = statusFilter === 'ALL' || o.overallStatus === statusFilter;
    const matchPriority = priorityFilter === 'ALL' || (o.priority || 'MEDIUM') === priorityFilter;
    const matchPay = paymentFilter === 'ALL' || (o.paymentStatus || 'PENDING') === paymentFilter;
    const matchDate = matchesDateRange(o.orderDate || o.createdAt, dateRange);
    return matchStatus && matchPriority && matchPay && matchDate;
  });

  const columns: Column<any>[] = [
    {
      key: 'orderNumber',
      header: 'Order #',
      render: (item) => (
        <Link
          href={`/orders/${item.id}`}
          style={{ fontWeight: 700, color: 'var(--accent-red)', textDecoration: 'none' }}
        >
          {item.orderNumber}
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
      key: 'dates',
      header: 'Order / Due Date',
      render: (item) => (
        <div style={{ fontSize: 11.5 }}>
          <div>Ordered: {new Date(item.orderDate).toLocaleDateString()}</div>
          <div
            style={{
              color: !['COMPLETED', 'DELIVERED', 'CANCELLED'].includes(item.overallStatus) && item.dueDate && new Date(item.dueDate) < new Date() ? 'var(--status-danger)' : 'var(--text-muted)',
              fontWeight: !['COMPLETED', 'DELIVERED', 'CANCELLED'].includes(item.overallStatus) && item.dueDate && new Date(item.dueDate) < new Date() ? 700 : 400,
            }}
          >
            Due: {item.dueDate ? new Date(item.dueDate).toLocaleDateString() : 'Immediate'}
          </div>
        </div>
      ),
      sortable: true,
    },
    {
      key: 'items',
      header: 'Items Summary',
      render: (item) => (
        <div style={{ fontSize: 12 }}>
          {item.items?.map((it: any, idx: number) => (
            <div key={idx} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 180 }}>
              {it.quantity}x {it.name}
            </div>
          ))}
        </div>
      ),
    },
    {
      key: 'totalAmount',
      header: 'Total Value',
      render: (item) => (
        <div style={{ fontWeight: 700, fontFamily: 'monospace', fontSize: 13 }}>
          {formatCurrency(item.totalAmount)}
        </div>
      ),
      sortable: true,
      width: '110px',
    },
    {
      key: 'statuses',
      header: 'Sub-Statuses',
      render: (item) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <StatusBadge status={item.paymentStatus} label={`Pay: ${item.paymentStatus}`} />
          <StatusBadge status={item.productionStatus} label={`Prod: ${item.productionStatus}`} />
        </div>
      ),
      width: '120px',
    },
    {
      key: 'overallStatus',
      header: 'Lifecycle Status',
      render: (item) => <StatusBadge status={item.overallStatus} />,
      sortable: true,
      width: '130px',
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (item) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Link
            href={`/orders/${item.id}`}
            className="btn btn-secondary btn-sm"
            style={{ fontSize: 11, padding: '3px 8px' }}
          >
            Manage <ArrowRight size={12} />
          </Link>
          <button
            onClick={() => handleOpenEditOrder(item)}
            className="btn btn-secondary btn-sm"
            style={{ padding: '4px 6px', color: 'var(--text-secondary)' }}
            title="Edit Order"
          >
            <Edit2 size={13} />
          </button>
          <HoldButton
            size="xs"
            holdTime={1100}
            doneLabel="Deleted"
            title="Hold to delete order"
            icon={<Trash2 size={12} />}
            onHold={() => performDeleteOrder(item.id)}
          >
            Del
          </HoldButton>
        </div>
      ),
      width: '160px',
    },
  ];

  return (
    <div>
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <ShoppingBag size={22} color="var(--accent-red)" /> Manufacturing Orders
          </h1>
          <p className="page-subtitle">
            Order Fulfillment &bull; Live Production Pipeline &bull; QC Gating &bull; Invoicing & Dispatch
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
          <Link href="/orders/new" className="btn btn-primary btn-sm">
            <Plus size={15} /> Book New Order
          </Link>
        </div>
      </div>

      {/* ORDER FULFILLMENT STAGE TRACK + COMMERCIAL SUMMARY */}
      <div className="card" style={{ marginBottom: 22 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div>
            <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Fulfillment Lifecycle Track</h3>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Click any stage card to filter orders &bull; Total Booked: <strong style={{ color: 'var(--text-primary)' }}>{formatCurrency(totalOrderValue)}</strong>
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <span className="badge badge-purple">{inProduction.length} In Production</span>
            <span className="badge badge-warning">{pendingQC.length} Pending QC</span>
            <span className="badge badge-success">{activeOrders.length} Active</span>
          </div>
        </div>

        <div
          className="mobile-2col-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
            gap: 10,
          }}
        >
          {[
            { value: 'ALL', label: 'All Orders', count: orders.length, total: totalOrderValue },
            ...ORDER_STATUSES.filter((s) =>
              ['CONFIRMED', 'IN_PRODUCTION', 'READY', 'DISPATCHED', 'COMPLETED'].includes(s.value)
            ).map((s) => {
              const matching = orders.filter((o) => o.overallStatus === s.value);
              return {
                value: s.value,
                label: s.label,
                count: matching.length,
                total: matching.reduce((acc, o) => acc + o.totalAmount, 0),
              };
            }),
          ].map((stage) => {
            const active = statusFilter === stage.value;
            const sharePct = orders.length > 0 ? Math.round((stage.count / orders.length) * 100) : 0;
            return (
              <button
                key={stage.value}
                type="button"
                onClick={() => setStatusFilter(stage.value)}
                style={{
                  textAlign: 'left',
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-sm)',
                  border: active ? '1px solid var(--accent-red)' : '1px solid var(--border-subtle)',
                  backgroundColor: active ? 'var(--accent-red-subtle)' : 'var(--bg-surface-elevated)',
                  cursor: 'pointer',
                  transition: 'all var(--transition-fast)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 600, color: active ? 'var(--accent-red)' : 'var(--text-muted)' }}>
                    {stage.label}
                  </span>
                  <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)' }}>{stage.count}</span>
                </div>
                <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  {formatCurrency(stage.total)}
                </div>
                <div style={{ height: 4, borderRadius: 999, backgroundColor: 'var(--chart-track)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${sharePct}%`,
                      height: '100%',
                      backgroundColor: active ? 'var(--accent-red)' : 'var(--status-info)',
                      borderRadius: 999,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lifecycle Status Filter Tabs + Extra Filters */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div className="tabs-container" style={{ marginBottom: 0 }}>
          <button
            className={`tab-btn ${statusFilter === 'ALL' ? 'active' : ''}`}
            onClick={() => setStatusFilter('ALL')}
          >
            All Orders ({orders.length})
          </button>
          {ORDER_STATUSES.map((st) => (
            <button
              key={st.value}
              className={`tab-btn ${statusFilter === st.value ? 'active' : ''}`}
              onClick={() => setStatusFilter(st.value)}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <GlideSelect
            size="sm"
            value={priorityFilter}
            onChange={(val) => setPriorityFilter(val)}
            options={[
              { value: 'ALL', label: 'All Priorities' },
              { value: 'URGENT', label: 'Urgent' },
              { value: 'HIGH', label: 'High' },
              { value: 'MEDIUM', label: 'Medium' },
              { value: 'LOW', label: 'Low' },
            ]}
            ariaLabel="Filter orders by priority"
          />
          <GlideSelect
            size="sm"
            value={paymentFilter}
            onChange={(val) => setPaymentFilter(val)}
            options={[
              { value: 'ALL', label: 'All Payments' },
              { value: 'PAID', label: 'Paid' },
              { value: 'PARTIAL', label: 'Partial' },
              { value: 'PENDING', label: 'Pending' },
            ]}
            ariaLabel="Filter orders by payment status"
          />
          <GlideSelect
            size="sm"
            value={dateRange}
            onChange={(val) => setDateRange(val)}
            options={DATE_RANGE_OPTIONS}
            ariaLabel="Filter orders by date range"
          />
        </div>
      </div>

      {/* Orders Data Table or Folder View */}
      {viewMode === 'folder' ? (
        <FolderDeck
          folderSize={1.22}
          variant="glass"
          emptyMessage="No orders match the current lifecycle stage."
          groups={(() => {
            const stages = ORDER_STATUSES.map((s) => s.value);
            const activeStages = stages.filter((st) => filteredOrders.some((o) => o.overallStatus === st));
            return activeStages.map((st, idx) => {
              const meta = ORDER_STATUSES.find((s) => s.value === st);
              const rows = filteredOrders.filter((o) => o.overallStatus === st);
              return {
                id: st,
                label: `${meta?.label || st} (${rows.length})`,
                color: ['#DC143C', '#2563EB', '#7C3AED', '#059669', '#D97706'][idx % 5],
                records: rows.map((o) => {
                  const stageIdx = Math.max(0, ORDER_STATUSES.findIndex((s) => s.value === o.overallStatus));
                  const pct = Math.round(((stageIdx + 1) / Math.max(1, ORDER_STATUSES.length - 1)) * 100);
                  return {
                    id: o.id,
                    code: o.orderNumber,
                    title: o.customer?.name || 'Client Order',
                    subtitle: o.customer?.company || `${o.items?.length || 0} item(s)`,
                    badge: o.overallStatus,
                    secondaryBadge: o.priority || 'MEDIUM',
                    details: [
                      { label: 'Due', value: o.dueDate ? new Date(o.dueDate).toLocaleDateString() : 'Immediate' },
                      { label: 'Prod / Pay', value: `${o.productionStatus} / ${o.paymentStatus}` },
                    ],
                    progress: {
                      percent: Math.min(100, pct),
                      color: o.overallStatus === 'COMPLETED' ? '#059669' : '#2563EB',
                      label: 'Fulfillment',
                    },
                    metricPrimary: formatCurrency(o.totalAmount),
                    metricSecondary: `${o.items?.length || 0} items`,
                    accent: 'var(--accent-red)',
                    actions: [
                      { label: 'Manage', variant: 'primary' as const, onClick: () => router.push(`/orders/${o.id}`) },
                      { label: 'Edit', variant: 'secondary' as const, onClick: () => handleOpenEditOrder(o) },
                      { label: 'Del', variant: 'danger' as const, onClick: () => handleDeleteOrder(o.id, o.orderNumber) },
                    ],
                    onOpen: () => router.push(`/orders/${o.id}`),
                  };
                }),
              } as FolderGroup;
            });
          })()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={filteredOrders}
          searchPlaceholder="Search orders by number, customer, part name..."
          searchKeys={['orderNumber', 'customer', 'items']}
          pageSize={10}
        />
      )}

      {/* Edit Order Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={`Edit Order: ${editOrderForm.orderNumber || ''}`}
      >
        <form onSubmit={handleUpdateOrder} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                Lifecycle Status
              </label>
              <GlideSelect
                value={editOrderForm.overallStatus || 'PENDING'}
                onChange={(val) => setEditOrderForm({ ...editOrderForm, overallStatus: val })}
                options={ORDER_STATUSES.map((st) => ({ value: st.value, label: st.label }))}
                fullWidth
                ariaLabel="Lifecycle Status"
              />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                Priority
              </label>
              <GlideSelect
                value={editOrderForm.priority || 'MEDIUM'}
                onChange={(val) => setEditOrderForm({ ...editOrderForm, priority: val })}
                options={[
                  { value: 'LOW', label: 'LOW', tag: 'Standard' },
                  { value: 'MEDIUM', label: 'MEDIUM', tag: 'Normal' },
                  { value: 'HIGH', label: 'HIGH', tag: 'Rush' },
                  { value: 'URGENT', label: 'URGENT', tag: 'Critical' },
                ]}
                fullWidth
                ariaLabel="Priority"
              />
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
              Target Due Date
            </label>
            <input
              type="date"
              className="input"
              value={editOrderForm.dueDate || ''}
              onChange={(e) => setEditOrderForm({ ...editOrderForm, dueDate: e.target.value })}
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
              Shipping Address
            </label>
            <textarea
              className="input"
              rows={2}
              value={editOrderForm.shippingAddress || ''}
              onChange={(e) => setEditOrderForm({ ...editOrderForm, shippingAddress: e.target.value })}
              style={{ width: '100%', resize: 'vertical' }}
            />
          </div>

          <div>
            <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
              Production & Delivery Notes
            </label>
            <textarea
              className="input"
              rows={2}
              value={editOrderForm.notes || ''}
              onChange={(e) => setEditOrderForm({ ...editOrderForm, notes: e.target.value })}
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
              Save Order Changes
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
