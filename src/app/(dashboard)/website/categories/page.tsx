'use client';

import React, { useEffect, useState } from 'react';
import { FolderTree, Plus, Edit2, Trash2, RefreshCw, CheckCircle2 } from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';

export default function WebsiteCategoriesPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editCat, setEditCat] = useState<any>(null);
  const [form, setForm] = useState({
    name: '',
    slug: '',
    description: '',
    imageUrl: '',
    displayOrder: 0,
    parentId: '',
    isActive: true,
    seoTitle: '',
    seoDescription: '',
  });
  const [reassignModal, setReassignModal] = useState<{ cat: any; productCount: number } | null>(null);
  const [reassignToId, setReassignToId] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/website/categories');
      if (res.ok) {
        const d = await res.json();
        setCategories(d.categories || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const openCreate = () => {
    setEditCat(null);
    setForm({
      name: '',
      slug: '',
      description: '',
      imageUrl: '',
      displayOrder: categories.length + 1,
      parentId: '',
      isActive: true,
      seoTitle: '',
      seoDescription: '',
    });
    setIsModalOpen(true);
  };

  const openEdit = (c: any) => {
    setEditCat(c);
    setForm({
      name: c.name || '',
      slug: c.slug || '',
      description: c.description || '',
      imageUrl: c.imageUrl || '',
      displayOrder: c.displayOrder || 0,
      parentId: c.parentId || '',
      isActive: c.isActive !== false,
      seoTitle: c.seoTitle || '',
      seoDescription: c.seoDescription || '',
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editCat ? `/api/website/categories/${editCat.id}` : '/api/website/categories';
    const method = editCat ? 'PATCH' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || 'Failed to save category');
      return;
    }
    setIsModalOpen(false);
    fetchCategories();
    showToast(editCat ? 'Category updated.' : 'Category created.');
  };

  const handleDelete = async (c: any, archiveOnly = false) => {
    const url = archiveOnly
      ? `/api/website/categories/${c.id}?archive=true`
      : `/api/website/categories/${c.id}`;
    const res = await fetch(url, { method: 'DELETE' });
    const data = await res.json();
    if (res.status === 409 && data.requiresReassignment) {
      const alternatives = categories.filter((x) => x.id !== c.id);
      setReassignToId(alternatives[0]?.id || '');
      setReassignModal({ cat: c, productCount: data.productCount });
      return;
    }
    if (!res.ok) {
      alert(data.error || 'Failed to delete category');
      return;
    }
    fetchCategories();
    showToast(data.message || 'Category updated.');
  };

  const handleConfirmReassign = async () => {
    if (!reassignModal || !reassignToId) return;
    const res = await fetch(
      `/api/website/categories/${reassignModal.cat.id}?reassignToId=${reassignToId}`,
      { method: 'DELETE' }
    );
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || 'Reassignment failed');
      return;
    }
    setReassignModal(null);
    fetchCategories();
    showToast(data.message);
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
          <h1 className="page-title"><FolderTree size={24} color="var(--accent-red)" /> Category Management</h1>
          <p className="page-subtitle">Organize storefront categories, hierarchy, display order, images &amp; SEO metadata</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={fetchCategories} className="btn btn-secondary btn-sm">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button onClick={openCreate} className="btn btn-primary btn-sm">
            <Plus size={15} /> Add Category
          </button>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Category</th>
              <th>Slug</th>
              <th>Parent</th>
              <th>Products</th>
              <th>Status</th>
              <th>SEO Title</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>Loading categories...</td></tr>
            ) : (
              categories.map((c) => (
                <tr key={c.id}>
                  <td style={{ fontWeight: 700 }}>{c.displayOrder}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {c.imageUrl && (
                        <img src={c.imageUrl} alt="" style={{ width: 38, height: 38, borderRadius: 8, objectFit: 'cover' }} />
                      )}
                      <div>
                        <div style={{ fontWeight: 600 }}>{c.name}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.description}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{c.slug}</td>
                  <td>{c.parent?.name || '—'}</td>
                  <td>{c._count?.products ?? 0}</td>
                  <td><StatusBadge status={c.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
                  <td style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{c.seoTitle || '—'}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button onClick={() => openEdit(c)} className="btn btn-secondary btn-sm"><Edit2 size={13} /> Edit</button>
                      <button onClick={() => handleDelete(c, false)} className="btn btn-danger btn-sm" title="Delete / Reassign"><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editCat ? 'Edit Category' : 'Add Category'}>
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Category Name *</label>
              <input className="form-control" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Slug</label>
              <input className="form-control" placeholder="auto-from-name" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Parent Category</label>
              <select className="form-control" value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })}>
                <option value="">None (Top Level)</option>
                {categories.filter((x) => x.id !== editCat?.id).map((x) => (
                  <option key={x.id} value={x.id}>{x.name}</option>
                ))}
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Display Order</label>
              <input className="form-control" type="number" value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })} />
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Image URL</label>
            <input className="form-control" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Description</label>
            <textarea className="form-control" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">SEO Title</label>
              <input className="form-control" value={form.seoTitle} onChange={(e) => setForm({ ...form, seoTitle: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Status</label>
              <select className="form-control" value={form.isActive ? 'true' : 'false'} onChange={(e) => setForm({ ...form, isActive: e.target.value === 'true' })}>
                <option value="true">Active (Visible on Website)</option>
                <option value="false">Inactive (Archived)</option>
              </select>
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">SEO Description</label>
            <input className="form-control" value={form.seoDescription} onChange={(e) => setForm({ ...form, seoDescription: e.target.value })} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
            <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary">Cancel</button>
            <button type="submit" className="btn btn-primary">Save Category</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(reassignModal)} onClose={() => setReassignModal(null)} title="Category In Use — Safe Reassignment">
        {reassignModal && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ fontSize: 13 }}>
              <strong>{reassignModal.cat.name}</strong> currently has <strong>{reassignModal.productCount}</strong> linked product(s). Select another category to reassign them before deleting, or archive this category instead.
            </p>
            <select className="form-control" value={reassignToId} onChange={(e) => setReassignToId(e.target.value)}>
              {categories.filter((c) => c.id !== reassignModal.cat.id).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button onClick={() => { handleDelete(reassignModal.cat, true); setReassignModal(null); }} className="btn btn-secondary">
                Archive Instead
              </button>
              <button onClick={handleConfirmReassign} disabled={!reassignToId} className="btn btn-danger">
                Reassign &amp; Delete
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
