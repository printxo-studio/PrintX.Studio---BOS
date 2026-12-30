'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Plus,
  Search,
  RefreshCw,
  Eye,
  Edit2,
  UserX,
  CheckCircle2,
} from 'lucide-react';
import { KPICard } from '@/components/ui/KPICard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import GlideSelect from '@/components/ui/GlideSelect';
import { formatCurrency } from '@/lib/calculations';

export default function WebsiteCustomersPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [includeDeactivated, setIncludeDeactivated] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    customerType: 'B2C',
    address: '',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '',
    status: 'ACTIVE',
    notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/website/customers?includeDeactivated=${includeDeactivated}`);
      if (res.ok) {
        const data = await res.json();
        setCustomers(data.customers || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, [includeDeactivated]);

  const filtered = useMemo(() => {
    return customers.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          c.name?.toLowerCase().includes(q) ||
          c.email?.toLowerCase().includes(q) ||
          c.phone?.toLowerCase().includes(q) ||
          c.customerCode?.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [customers, search, statusFilter]);

  const openCreate = () => {
    setEditId(null);
    setForm({
      name: '',
      email: '',
      phone: '',
      company: '',
      customerType: 'B2C',
      address: '',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '',
      status: 'ACTIVE',
      notes: '',
    });
    setIsModalOpen(true);
  };

  const openEdit = (c: any) => {
    setEditId(c.id);
    setForm({
      name: c.name || '',
      email: c.email || '',
      phone: c.phone || '',
      company: c.company || '',
      customerType: c.customerType || 'B2C',
      address: c.address || '',
      city: c.city || '',
      state: c.state || '',
      pincode: c.pincode || '',
      status: c.status || 'ACTIVE',
      notes: c.notes || '',
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editId ? `/api/website/customers/${editId}` : '/api/website/customers';
      const method = editId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Failed to save customer');
      } else {
        setIsModalOpen(false);
        fetchCustomers();
        showToast(editId ? 'Customer updated.' : 'Customer created.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (c: any) => {
    if (
      !confirm(
        `Remove or deactivate "${c.name}" (${c.customerCode})? Customers with order/payment history are safely deactivated so financial records stay intact.`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/website/customers/${c.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok) {
      showToast(data.message || 'Customer updated.');
      fetchCustomers();
    } else {
      alert(data.error || 'Operation failed');
    }
  };

  const totalSpend = customers.reduce((s, c) => s + (c.totalSpending || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {toast && (
        <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, backgroundColor: 'var(--bg-tooltip)', color: 'var(--text-tooltip)', padding: '12px 18px', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
          <CheckCircle2 size={16} color="#22c55e" /> {toast}
        </div>
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title"><Users size={24} color="var(--accent-red)" /> Website Customer Management</h1>
          <p className="page-subtitle">Storefront accounts, orders, wishlists, quotations &amp; activity tracking</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={fetchCustomers} className="btn btn-secondary btn-sm">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button onClick={openCreate} className="btn btn-primary btn-sm">
            <Plus size={15} /> Add Customer
          </button>
        </div>
      </div>

      <div className="kpi-grid" style={{ gap: 12, marginBottom: 0 }}>
        <KPICard label="Total Customers" value={customers.length} icon={Users} />
        <KPICard label="Active Accounts" value={customers.filter((c) => c.status === 'ACTIVE').length} icon={Users} accentColor="#059669" />
        <KPICard label="Total Customer Spending" value={formatCurrency(totalSpend)} icon={Users} accentColor="#DC143C" />
        <KPICard label="Total Wishlisted Items" value={customers.reduce((s, c) => s + (c.wishlistCount || 0), 0)} icon={Users} />
      </div>

      <div className="filter-bar-card">
        <div className="filter-bar-top">
          <div className="filter-search-box">
            <Search size={15} color="var(--text-muted)" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by customer ID, name, email, phone..."
              style={{ background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', width: '100%', fontSize: 13 }}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <GlideSelect
              size="sm"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'ALL', label: 'All Statuses' },
                { value: 'ACTIVE', label: 'Active' },
                { value: 'INACTIVE', label: 'Inactive' },
                { value: 'BLOCKED', label: 'Blocked' },
              ]}
              ariaLabel="Status filter"
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input type="checkbox" checked={includeDeactivated} onChange={(e) => setIncludeDeactivated(e.target.checked)} />
              Show deactivated
            </label>
          </div>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Customer ID</th>
              <th>Name &amp; Contact</th>
              <th>Registered</th>
              <th>Status</th>
              <th>Orders</th>
              <th>Total Spending</th>
              <th>Wishlists</th>
              <th>Quotes</th>
              <th>Reviews</th>
              <th>Last Activity</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={11} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>Loading customers...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={11} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>No customers matched.</td></tr>
            ) : (
              filtered.map((c) => (
                <tr key={c.id}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--accent-red)' }}>{c.customerCode}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{c.email || '—'} &bull; {c.phone || '—'}</div>
                  </td>
                  <td style={{ fontSize: 12 }}>{new Date(c.registrationDate).toLocaleDateString('en-IN')}</td>
                  <td><StatusBadge status={c.isDeactivated ? 'INACTIVE' : c.status} /></td>
                  <td style={{ fontWeight: 600 }}>{c.totalOrders}</td>
                  <td style={{ fontWeight: 700 }}>{formatCurrency(c.totalSpending)}</td>
                  <td>{c.wishlistCount}</td>
                  <td>{c.quotationCount}</td>
                  <td>{c.reviewCount}</td>
                  <td style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    {c.lastActivity ? new Date(c.lastActivity).toLocaleDateString('en-IN') : '—'}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Link href={`/website/customers/${c.id}`} className="btn btn-secondary btn-sm" title="Customer Overview">
                        <Eye size={13} /> View
                      </Link>
                      <button onClick={() => openEdit(c)} className="btn btn-ghost btn-sm" title="Edit">
                        <Edit2 size={13} />
                      </button>
                      <button onClick={() => handleDeactivate(c)} className="btn btn-danger btn-sm" title="Deactivate / Delete">
                        <UserX size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editId ? 'Edit Website Customer' : 'Add Website Customer'}>
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Name *</label>
              <input className="form-control" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Email</label>
              <input className="form-control" type="email" disabled={Boolean(editId)} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Phone</label>
              <input className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Status</label>
              <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
                <option value="BLOCKED">BLOCKED</option>
              </select>
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Address</label>
            <input className="form-control" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
            <input className="form-control" placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            <input className="form-control" placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
            <input className="form-control" placeholder="Pincode" value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Internal Notes</label>
            <textarea className="form-control" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
            <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn btn-primary">{saving ? 'Saving...' : 'Save Customer'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
