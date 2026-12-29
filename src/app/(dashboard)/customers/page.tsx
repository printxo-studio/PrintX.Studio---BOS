'use client';

import { useLiveRefresh } from '@/lib/live';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  UserCheck,
  Plus,
  Building,
  Phone,
  Mail,
  MapPin,
  FileText,
  ShoppingBag,
  ExternalLink,
  Star,
  Edit2,
  Trash2,
  List,
  FolderOpen,
} from 'lucide-react';
import { DataTable, Column } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import GlideSelect from '@/components/ui/GlideSelect';
import HoldButton from '@/components/ui/HoldButton';
import { FolderDeck, FolderGroup } from '@/components/ui/FolderDeck';
import { formatCurrency } from '@/lib/calculations';
import { DATE_RANGE_OPTIONS, matchesDateRange } from '@/lib/dateFilters';

export default function CustomersPage() {
  const router = useRouter();
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editCustomerData, setEditCustomerData] = useState<any>({});
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [dateRange, setDateRange] = useState('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'folder'>('table');

  // New Customer Form State
  const [formData, setFormData] = useState({
    name: '',
    company: '',
    customerType: 'B2B',
    phone: '',
    email: '',
    gstin: '',
    address: '',
    city: 'Bangalore',
    state: 'Karnataka',
    notes: '',
  });

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/crm/customers', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setCustomers(data);
      }
    } catch (err) {
      console.error('Failed to load customers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  // Keep all KPI cards, tables, and operational statuses live
  useLiveRefresh(() => {
    void fetchCustomers();
  }, { intervalMs: 15000, refreshOnFocus: true });

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/crm/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      if (res.ok) {
        setIsNewModalOpen(false);
        setFormData({
          name: '',
          company: '',
          customerType: 'B2B',
          phone: '',
          email: '',
          gstin: '',
          address: '',
          city: 'Bangalore',
          state: 'Karnataka',
          notes: '',
        });
        fetchCustomers();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenEditCustomer = (customer: any) => {
    setEditCustomerData({
      id: customer.id,
      name: customer.name || '',
      company: customer.company || '',
      customerType: customer.customerType || 'B2B',
      phone: customer.phone || '',
      email: customer.email || '',
      gstin: customer.gstin || '',
      address: customer.address || '',
      city: customer.city || '',
      state: customer.state || '',
      status: customer.status || 'ACTIVE',
      rating: customer.rating !== undefined ? customer.rating : 5.0,
      notes: customer.notes || '',
    });
    setIsEditModalOpen(true);
  };

  const handleUpdateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`/api/crm/customers/${editCustomerData.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editCustomerData),
      });
      if (res.ok) {
        setIsEditModalOpen(false);
        fetchCustomers();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const performDeleteCustomer = async (id: string) => {
    try {
      const res = await fetch(`/api/crm/customers/${id}`, { method: 'DELETE' });
      if (res.ok) fetchCustomers();
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  const handleDeleteCustomer = async (id: string) => {
    if (!confirm('Are you sure you want to delete this customer record? Note: Associated records may also be affected.')) return;
    await performDeleteCustomer(id);
  };

  const citiesList = Array.from(new Set(customers.map((c) => c.city).filter(Boolean))) as string[];

  const filteredCustomers = customers.filter((c) => {
    const matchType = typeFilter === 'ALL' || c.customerType === typeFilter;
    const matchStatus = statusFilter === 'ALL' || (c.status || 'ACTIVE') === statusFilter;
    const matchCity = cityFilter === 'ALL' || c.city === cityFilter;
    const matchDate = matchesDateRange(c.createdAt, dateRange);
    return matchType && matchStatus && matchCity && matchDate;
  });

  const columns: Column<any>[] = [
    {
      key: 'customerCode',
      header: 'Code',
      render: (item) => (
        <Link
          href={`/customers/${item.id}`}
          style={{
            fontWeight: 700,
            color: 'var(--accent-red)',
            textDecoration: 'none',
          }}
        >
          {item.customerCode}
        </Link>
      ),
      sortable: true,
      width: '110px',
    },
    {
      key: 'name',
      header: 'Customer / Business',
      render: (item) => (
        <div>
          <Link
            href={`/customers/${item.id}`}
            style={{ fontWeight: 600, color: 'var(--text-primary)', textDecoration: 'none' }}
          >
            {item.name}
          </Link>
          {item.company && (
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.company}</div>
          )}
        </div>
      ),
      sortable: true,
    },
    {
      key: 'customerType',
      header: 'Type',
      render: (item) => <StatusBadge status={item.customerType} />,
      sortable: true,
      width: '100px',
    },
    {
      key: 'contact',
      header: 'Contact Info',
      render: (item) => (
        <div style={{ fontSize: 11.5 }}>
          {item.phone && <div>{item.phone}</div>}
          {item.email && <div style={{ color: 'var(--text-muted)' }}>{item.email}</div>}
        </div>
      ),
    },
    {
      key: 'city',
      header: 'Location',
      render: (item) => (
        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
          {item.city || '—'}, {item.state || 'India'}
        </span>
      ),
      sortable: true,
    },
    {
      key: 'gstin',
      header: 'GSTIN',
      render: (item) => (
        <span style={{ fontFamily: 'monospace', fontSize: 11.5 }}>
          {item.gstin || '—'}
        </span>
      ),
    },
    {
      key: 'rating',
      header: 'Rating',
      render: (item) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <Star size={12} color="#f59e0b" fill="#f59e0b" />
          <span style={{ fontWeight: 600, fontSize: 12 }}>{item.rating || 5.0}</span>
        </div>
      ),
      sortable: true,
      width: '90px',
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => <StatusBadge status={item.status} />,
      sortable: true,
      width: '100px',
    },
    {
      key: 'actions',
      header: 'Action',
      render: (item) => (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <Link
            href={`/customers/${item.id}`}
            className="btn btn-secondary btn-sm"
            style={{ fontSize: 11, padding: '3px 8px' }}
            title="View 360° Profile"
          >
            360° <ExternalLink size={11} />
          </Link>
          <button
            onClick={() => handleOpenEditCustomer(item)}
            className="btn btn-ghost btn-sm"
            style={{ padding: '3px 6px', color: 'var(--text-secondary)' }}
            title="Edit Customer"
          >
            <Edit2 size={13} />
          </button>
          <HoldButton
            size="xs"
            holdTime={1100}
            doneLabel="Deleted"
            title="Hold to delete customer"
            icon={<Trash2 size={12} />}
            onHold={() => performDeleteCustomer(item.id)}
          >
            Del
          </HoldButton>
        </div>
      ),
      width: '180px',
    },
  ];

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <UserCheck size={22} color="var(--accent-red)" /> Customer Master Directory
          </h1>
          <p className="page-subtitle">
            B2B Client Registry &bull; Commercial History &bull; GSTIN Compliance &bull; Lifetime Value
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
          <button
            onClick={() => setIsNewModalOpen(true)}
            className="btn btn-primary btn-sm"
          >
            <Plus size={15} /> Add New Customer
          </button>
        </div>
      </div>

      {/* CLIENT SEGMENTS & TOP ACCOUNTS SPOTLIGHT */}
      <div className="dashboard-grid-analytics" style={{ marginBottom: 22 }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Top Client Accounts</h3>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                Direct 360° access to key commercial &amp; recurring partners
              </p>
            </div>
            <span className="badge badge-neutral">{customers.length} Total</span>
          </div>

          <div className="mobile-2col-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
            {customers.slice(0, 3).map((c) => (
              <Link
                key={c.id}
                href={`/customers/${c.id}`}
                style={{
                  textDecoration: 'none',
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent-red)', fontFamily: 'monospace' }}>
                    {c.customerCode}
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#f59e0b' }}>★ {c.rating || 5.0}</span>
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>{c.name}</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  {c.company || c.city || 'Studio Client'} &bull; {c.customerType}
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Segment Distribution</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {['B2B', 'B2C', 'INSTITUTIONAL', 'MAKER'].map((seg) => {
              const count = customers.filter((c) => c.customerType === seg).length;
              const active = typeFilter === seg;
              return (
                <button
                  key={seg}
                  type="button"
                  onClick={() => setTypeFilter(active ? 'ALL' : seg)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: active ? 'var(--accent-red-subtle)' : 'var(--bg-surface-elevated)',
                    border: active ? '1px solid var(--accent-red)' : '1px solid var(--border-subtle)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)' }}>{seg}</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)' }}>{count}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filter Tabs + Extra Filters */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div className="tabs-container" style={{ marginBottom: 0 }}>
          {['ALL', 'B2B', 'B2C', 'INSTITUTIONAL', 'MAKER'].map((type) => (
            <button
              key={type}
              className={`tab-btn ${typeFilter === type ? 'active' : ''}`}
              onClick={() => setTypeFilter(type)}
            >
              {type === 'ALL' ? 'All Customers' : type}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <GlideSelect
            size="sm"
            value={statusFilter}
            onChange={(val) => setStatusFilter(val)}
            options={[
              { value: 'ALL', label: 'All Statuses' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'PROSPECT', label: 'Prospect' },
              { value: 'INACTIVE', label: 'Inactive' },
              { value: 'BLOCKED', label: 'Blocked' },
            ]}
            ariaLabel="Filter customers by status"
          />
          {citiesList.length > 0 && (
            <GlideSelect
              size="sm"
              value={cityFilter}
              onChange={(val) => setCityFilter(val)}
              options={[
                { value: 'ALL', label: 'All Cities' },
                ...citiesList.map((city) => ({ value: city, label: city })),
              ]}
              ariaLabel="Filter customers by city"
            />
          )}
          <GlideSelect
            size="sm"
            value={dateRange}
            onChange={(val) => setDateRange(val)}
            options={DATE_RANGE_OPTIONS}
            ariaLabel="Filter customers by date added"
          />
        </div>
      </div>

      {/* Customers Data Table or Folder View */}
      {viewMode === 'folder' ? (
        <FolderDeck
          folderSize={1.22}
          variant="glass"
          emptyMessage="No customer records found for this segment."
          groups={(() => {
            const segs = ['B2B', 'B2C', 'INSTITUTIONAL', 'MAKER'];
            const activeSegs = segs.filter((s) => filteredCustomers.some((c) => (c.customerType || 'B2B') === s));
            return activeSegs.map((seg, idx) => {
              const rows = filteredCustomers.filter((c) => (c.customerType || 'B2B') === seg);
              return {
                id: seg,
                label: `${seg} (${rows.length})`,
                color: ['#DC143C', '#2563EB', '#059669', '#D97706'][idx % 4],
                records: rows.map((c) => ({
                  id: c.id,
                  code: c.customerCode,
                  title: c.name,
                  subtitle: c.company || c.city || 'Direct Client',
                  badge: c.status || 'ACTIVE',
                  secondaryBadge: c.customerType || 'B2B',
                  details: [
                    { label: 'Contact', value: c.phone || c.email || '—' },
                    { label: 'GSTIN / City', value: c.gstin || c.city || '—' },
                  ],
                  progress: {
                    percent: Math.min(100, Math.round(((c.rating ?? 5) / 5) * 100)),
                    color: '#D97706',
                    label: `Rating ${(c.rating ?? 5).toFixed(1)}★`,
                  },
                  metricPrimary: formatCurrency(c.totalSpend || 0),
                  metricSecondary: `${c._count?.orders || 0} orders • ${c._count?.quotes || 0} quotes`,
                  accent: 'var(--accent-red)',
                  actions: [
                    { label: '360°', variant: 'primary' as const, onClick: () => router.push(`/customers/${c.id}`) },
                    { label: 'Edit', variant: 'secondary' as const, onClick: () => handleOpenEditCustomer(c) },
                    { label: 'Del', variant: 'danger' as const, onClick: () => handleDeleteCustomer(c.id) },
                  ],
                  onOpen: () => router.push(`/customers/${c.id}`),
                })),
              } as FolderGroup;
            });
          })()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={filteredCustomers}
          searchPlaceholder="Search customers by name, company, code, GSTIN, phone, city..."
          searchKeys={['name', 'company', 'customerCode', 'gstin', 'phone', 'email', 'city']}
          pageSize={10}
        />
      )}

      {/* NEW CUSTOMER MODAL */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Create Customer Master Record"
      >
        <form onSubmit={handleCreateCustomer}>
          <div className="form-group">
            <label className="form-label">Customer / Primary Contact *</label>
            <input
              type="text"
              required
              className="form-control"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Rahul Mehta"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Company Name</label>
              <input
                type="text"
                className="form-control"
                value={formData.company}
                onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                placeholder="e.g. Studio K Architecture"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Customer Type</label>
              <GlideSelect
                value={formData.customerType}
                onChange={(val) => setFormData({ ...formData, customerType: val })}
                options={[
                  { value: 'B2B', label: 'B2B (Corporate / Industrial)' },
                  { value: 'B2C', label: 'B2C (Direct Consumer)' },
                  { value: 'INSTITUTIONAL', label: 'Institutional / Research' },
                  { value: 'MAKER', label: 'Maker / Hobbyist' },
                ]}
                fullWidth
                ariaLabel="Customer Type"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Phone</label>
              <input
                type="text"
                className="form-control"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+91..."
              />
            </div>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                type="email"
                className="form-control"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="client@domain.com"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">GSTIN (for Tax Invoices)</label>
              <input
                type="text"
                className="form-control"
                value={formData.gstin}
                onChange={(e) => setFormData({ ...formData, gstin: e.target.value })}
                placeholder="29ABCDE1234F1Z5"
              />
            </div>
            <div className="form-group">
              <label className="form-label">City</label>
              <input
                type="text"
                className="form-control"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                placeholder="Bangalore"
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Billing & Shipping Address</label>
            <textarea
              className="form-control"
              rows={2}
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder="Street, Industrial Area, Pincode..."
            />
          </div>

          <div className="form-group">
            <label className="form-label">Internal Engineering / Client Notes</label>
            <textarea
              className="form-control"
              rows={2}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Material preferences, QA tolerances, payment terms..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsNewModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Customer
            </button>
          </div>
        </form>
      </Modal>

      {/* EDIT CUSTOMER MODAL */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={`Edit Customer (${editCustomerData.name || ''})`}
      >
        <form onSubmit={handleUpdateCustomer}>
          <div className="form-group">
            <label className="form-label">Client / Contact Name *</label>
            <input
              type="text"
              required
              className="form-control"
              value={editCustomerData.name || ''}
              onChange={(e) => setEditCustomerData({ ...editCustomerData, name: e.target.value })}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Company Name</label>
              <input
                type="text"
                className="form-control"
                value={editCustomerData.company || ''}
                onChange={(e) => setEditCustomerData({ ...editCustomerData, company: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Customer Classification</label>
              <GlideSelect
                value={editCustomerData.customerType || 'B2B'}
                onChange={(val) => setEditCustomerData({ ...editCustomerData, customerType: val })}
                options={[
                  { value: 'B2B', label: 'B2B Enterprise' },
                  { value: 'B2C', label: 'B2C Direct Consumer' },
                  { value: 'INSTITUTIONAL', label: 'Institutional / University' },
                  { value: 'MAKER', label: 'Maker / Hobbyist' },
                ]}
                fullWidth
                ariaLabel="Customer Classification"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input
                type="text"
                className="form-control"
                value={editCustomerData.phone || ''}
                onChange={(e) => setEditCustomerData({ ...editCustomerData, phone: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input
                type="email"
                className="form-control"
                value={editCustomerData.email || ''}
                onChange={(e) => setEditCustomerData({ ...editCustomerData, email: e.target.value })}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">GSTIN Identification</label>
              <input
                type="text"
                className="form-control"
                value={editCustomerData.gstin || ''}
                onChange={(e) => setEditCustomerData({ ...editCustomerData, gstin: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Status</label>
              <GlideSelect
                value={editCustomerData.status || 'ACTIVE'}
                onChange={(val) => setEditCustomerData({ ...editCustomerData, status: val })}
                options={[
                  { value: 'ACTIVE', label: 'Active' },
                  { value: 'INACTIVE', label: 'Inactive' },
                  { value: 'PROSPECT', label: 'Prospect' },
                  { value: 'BLOCKED', label: 'Blocked' },
                ]}
                fullWidth
                ariaLabel="Customer Status"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">City</label>
              <input
                type="text"
                className="form-control"
                value={editCustomerData.city || ''}
                onChange={(e) => setEditCustomerData({ ...editCustomerData, city: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">State</label>
              <input
                type="text"
                className="form-control"
                value={editCustomerData.state || ''}
                onChange={(e) => setEditCustomerData({ ...editCustomerData, state: e.target.value })}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Billing & Shipping Address</label>
            <textarea
              className="form-control"
              rows={2}
              value={editCustomerData.address || ''}
              onChange={(e) => setEditCustomerData({ ...editCustomerData, address: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Notes</label>
            <textarea
              className="form-control"
              rows={2}
              value={editCustomerData.notes || ''}
              onChange={(e) => setEditCustomerData({ ...editCustomerData, notes: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsEditModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Changes
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
