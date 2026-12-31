'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Package,
  Plus,
  Search,
  Eye,
  EyeOff,
  Star,
  Edit2,
  RefreshCw,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { KPICard } from '@/components/ui/KPICard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import GlideSelect from '@/components/ui/GlideSelect';
import { formatCurrency } from '@/lib/calculations';
import { normalizeProductColorConfig, ProductColorConfig } from '@/lib/bambu-colors';
import { ProductColorConfigField } from '@/components/products/ProductColorConfigField';
import { StlUploadField } from '@/components/products/StlUploadField';

export default function WebsiteProductsPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [colors, setColors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('ALL');
  const [toast, setToast] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [masterInfo, setMasterInfo] = useState<any>(null);
  const [form, setForm] = useState<any>({
    name: '',
    sku: '',
    slug: '',
    categoryId: '',
    shortDescription: '',
    description: '',
    sellingPrice: 999,
    salePrice: '',
    productionCost: 250,
    stockQuantity: 50,
    stockVisibility: true,
    isPublished: true,
    isFeatured: false,
    dimensions: '120 x 85 x 65 mm',
    materialName: 'PLA',
    allowedMaterials: ['PLA'],
    colorOptions: [] as string[],
    colorConfig: { mode: 'CUSTOM' } as ProductColorConfig,
    stlFileUrl: '',
    imageUrl: '',
    imagesText: '',
    specsText: '',
    relatedProductIds: [] as string[],
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/website/products');
      if (res.ok) {
        const d = await res.json();
        setProducts(d.products || []);
        setCategories(d.categories || []);
        setMaterials(d.materials || []);
        setColors(d.colors || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (filterMode === 'LIVE' && !p.isPublished) return false;
      if (filterMode === 'HIDDEN' && p.isPublished) return false;
      if (filterMode === 'FEATURED' && !p.isFeatured) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !p.name?.toLowerCase().includes(q) &&
          !p.sku?.toLowerCase().includes(q) &&
          !p.category?.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [products, search, filterMode]);

  const openCreate = () => {
    setEditId(null);
    setMasterInfo(null);
    setForm({
      name: '',
      sku: '',
      slug: '',
      categoryId: categories[0]?.id || '',
      shortDescription: '',
      description: '',
      sellingPrice: 999,
      salePrice: '',
      productionCost: 250,
      stockQuantity: 50,
      stockVisibility: true,
      isPublished: true,
      isFeatured: false,
      dimensions: '120 x 85 x 65 mm',
      materialName: materials[0]?.code || 'PLA',
      allowedMaterials: [materials[0]?.code || 'PLA'],
      colorOptions: [],
      colorConfig: { mode: 'CUSTOM' },
      stlFileUrl: '',
      imageUrl: '',
      imagesText: '',
      specsText: '',
      relatedProductIds: [],
    });
    setModalOpen(true);
  };

  const openEdit = (p: any) => {
    setEditId(p.id);
    setMasterInfo({
      sku: p.sku,
      currentVersion: p.currentVersion,
      recommendedPrinter: p.recommendedPrinter,
      nozzleSize: p.nozzleSize,
      layerHeight: p.layerHeight,
      infillPercent: p.infillPercent,
      standardPrintTimeHours: p.standardPrintTimeHours,
      standardFilamentGrams: p.standardFilamentGrams,
    });
    const imgs = Array.isArray(p.images) ? p.images.map((i: any) => (typeof i === 'string' ? i : i.url)).filter(Boolean) : [];
    const specsObj = p.specifications && typeof p.specifications === 'object' ? p.specifications : null;
    const activeVersion = p.versions?.find((v: any) => v.active) || p.versions?.[0];
    setForm({
      name: p.name || '',
      sku: p.sku || '',
      slug: p.slug || '',
      categoryId: p.categoryId || '',
      shortDescription: p.shortDescription || '',
      description: p.description || '',
      sellingPrice: p.sellingPrice || 0,
      salePrice: p.salePrice ?? '',
      productionCost: p.productionCost || 0,
      stockQuantity: p.stockQuantity ?? 50,
      stockVisibility: p.stockVisibility !== false,
      isPublished: Boolean(p.isPublished),
      isFeatured: Boolean(p.isFeatured),
      dimensions: p.dimensions || '',
      materialName: p.materialName || 'PLA',
      allowedMaterials: Array.isArray(p.allowedMaterials) && p.allowedMaterials.length > 0 ? p.allowedMaterials : [p.materialName || 'PLA'],
      colorOptions: Array.isArray(p.colorOptions) ? p.colorOptions : [],
      colorConfig: normalizeProductColorConfig(specsObj, p.colorOptions),
      stlFileUrl: activeVersion?.stlFileUrl || '',
      imageUrl: p.imageUrl || imgs[0] || '',
      imagesText: imgs.join('\n'),
      specsText: specsObj
        ? Object.entries(specsObj)
            .filter(([k]) => k !== 'colorConfig')
            .map(([k, v]) => `${k}: ${v}`)
            .join('\n')
        : '',
      relatedProductIds: Array.isArray(p.relatedProductIds) ? p.relatedProductIds : [],
    });
    setModalOpen(true);
  };

  const toggleQuick = async (p: any, field: 'isPublished' | 'isFeatured' | 'stockVisibility') => {
    const nextVal = !p[field];
    setProducts((prev) => prev.map((x) => (x.id === p.id ? { ...x, [field]: nextVal } : x)));
    const res = await fetch(`/api/website/products/${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [field]: nextVal }),
    });
    if (res.ok) {
      showToast(`Updated ${p.name}.`);
    } else {
      fetchData();
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const images = form.imagesText
      .split('\n')
      .map((s: string) => s.trim())
      .filter(Boolean)
      .map((url: string) => ({ url, altText: form.name }));

    const specifications: Record<string, any> = {};
    form.specsText.split('\n').forEach((line: string) => {
      const idx = line.indexOf(':');
      if (idx > 0) {
        specifications[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
      }
    });
    specifications.colorConfig = form.colorConfig || { mode: 'CUSTOM' };

    const payload = {
      ...form,
      images: images.length > 0 ? images : form.imageUrl ? [{ url: form.imageUrl, altText: form.name }] : [],
      imageUrl: form.imageUrl || images[0]?.url || null,
      specifications,
    };

    const url = editId ? `/api/website/products/${editId}` : '/api/website/products';
    const method = editId ? 'PATCH' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const d = await res.json();
    if (!res.ok) {
      alert(d.error || 'Failed to save product');
      return;
    }
    setModalOpen(false);
    fetchData();
    showToast(editId ? 'Website listing updated.' : 'Website product added.');
  };

  const toggleArr = (arr: string[], val: string) =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {toast && (
        <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, backgroundColor: 'var(--bg-tooltip)', color: 'var(--text-tooltip)', padding: '12px 18px', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
          <CheckCircle2 size={16} color="#22c55e" /> {toast}
        </div>
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title"><Package size={24} color="var(--accent-red)" /> Website Product Management</h1>
          <p className="page-subtitle">
            Control storefront visibility, featured items, sale prices, categories, materials, colours &amp; specifications (Master BOS CAD data preserved)
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={fetchData} className="btn btn-secondary btn-sm">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button onClick={openCreate} className="btn btn-primary btn-sm">
            <Plus size={15} /> Add Website Product
          </button>
        </div>
      </div>

      <div className="kpi-grid" style={{ gap: 12, marginBottom: 0 }}>
        <KPICard label="Total Products" value={products.length} icon={Package} />
        <KPICard label="Published Live" value={products.filter((p) => p.isPublished).length} icon={Eye} accentColor="#059669" />
        <KPICard label="Featured" value={products.filter((p) => p.isFeatured).length} icon={Star} accentColor="#D97706" />
        <KPICard label="Total Views" value={products.reduce((s, p) => s + (p.viewCount || 0), 0)} icon={Eye} accentColor="#2563EB" />
      </div>

      <div className="filter-bar-card">
        <div className="filter-bar-top">
          <div className="filter-search-box">
            <Search size={15} color="var(--text-muted)" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products by name, SKU, category..."
              style={{ background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', width: '100%', fontSize: 13 }}
            />
          </div>
          <GlideSelect
            size="sm"
            value={filterMode}
            onChange={setFilterMode}
            options={[
              { value: 'ALL', label: 'All Products' },
              { value: 'LIVE', label: 'Published Only' },
              { value: 'HIDDEN', label: 'Unpublished' },
              { value: 'FEATURED', label: 'Featured Only' },
            ]}
            ariaLabel="Filter visibility"
          />
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Product (Master SKU)</th>
              <th>Category</th>
              <th>Pricing / Sale</th>
              <th>Materials &amp; Colours</th>
              <th>Stock</th>
              <th>Visibility</th>
              <th>Featured</th>
              <th>Stats</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={9} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>Loading products...</td></tr>
            ) : (
              filtered.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {p.imageUrl && (
                        <img src={p.imageUrl} alt="" style={{ width: 42, height: 42, borderRadius: 10, objectFit: 'cover' }} />
                      )}
                      <div>
                        <div style={{ fontWeight: 700 }}>{p.name}</div>
                        <div style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--accent-red)' }}>
                          {p.sku} <span style={{ color: 'var(--text-muted)' }}>• v{p.currentVersion}</span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>{p.categoryRef?.name || p.category || '—'}</td>
                  <td>
                    <div style={{ fontWeight: 700 }}>{formatCurrency(p.salePrice ?? p.sellingPrice)}</div>
                    {p.salePrice && (
                      <div style={{ fontSize: 11, textDecoration: 'line-through', color: 'var(--text-muted)' }}>
                        {formatCurrency(p.sellingPrice)}
                      </div>
                    )}
                  </td>
                  <td style={{ fontSize: 11.5 }}>
                    <div><strong>{(p.allowedMaterials || [p.materialName]).filter(Boolean).join(', ')}</strong></div>
                    <div style={{ color: 'var(--text-muted)' }}>
                      {(Array.isArray(p.colorOptions) ? p.colorOptions : []).slice(0, 3).join(', ') || 'Default'}
                    </div>
                  </td>
                  <td>
                    <div>{p.stockQuantity} units</div>
                    <button onClick={() => toggleQuick(p, 'stockVisibility')} className="btn btn-ghost btn-sm" style={{ padding: '2px 6px', fontSize: 10.5 }}>
                      {p.stockVisibility !== false ? 'Stock Shown' : 'Stock Hidden'}
                    </button>
                  </td>
                  <td>
                    <button onClick={() => toggleQuick(p, 'isPublished')} className={`btn btn-sm ${p.isPublished ? 'btn-primary' : 'btn-secondary'}`}>
                      {p.isPublished ? <Eye size={13} /> : <EyeOff size={13} />}
                      {p.isPublished ? 'Published' : 'Hidden'}
                    </button>
                  </td>
                  <td>
                    <button onClick={() => toggleQuick(p, 'isFeatured')} className={`btn btn-sm ${p.isFeatured ? 'btn-primary' : 'btn-secondary'}`}>
                      <Star size={13} /> {p.isFeatured ? 'Featured' : 'Standard'}
                    </button>
                  </td>
                  <td style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    <div>{p.viewCount || 0} views</div>
                    <div>{p._count?.wishlistItems || 0} saves &bull; {p._count?.orderItems || 0} orders</div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button onClick={() => openEdit(p)} className="btn btn-secondary btn-sm"><Edit2 size={13} /> Edit</button>
                      <Link href={`/products/${p.id}`} className="btn btn-ghost btn-sm" title="View Master CAD Specs"><ExternalLink size={13} /></Link>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editId ? 'Edit Website Product Presentation' : 'Add Website Product'} maxWidth="780px">
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {masterInfo && (
            <div style={{ padding: 12, borderRadius: 12, backgroundColor: 'var(--bg-surface-elevated)', border: '1px solid var(--border-subtle)', fontSize: 12 }}>
              <div style={{ fontWeight: 700, marginBottom: 4, color: 'var(--accent-red)' }}>Master BOS Engineering Info (Read-Only)</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, color: 'var(--text-secondary)' }}>
                <span>SKU: <strong>{masterInfo.sku}</strong></span>
                <span>Rev: <strong>v{masterInfo.currentVersion}</strong></span>
                <span>Layer: <strong>{masterInfo.layerHeight}mm</strong></span>
                <span>Infill: <strong>{masterInfo.infillPercent}%</strong></span>
                <span>Print Time: <strong>{masterInfo.standardPrintTimeHours}h</strong></span>
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Product Name *</label>
              <input className="form-control" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Category</label>
              <select className="form-control" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Regular Price (₹)</label>
              <input className="form-control" type="number" required value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: Number(e.target.value) })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Sale Price (₹ optional)</label>
              <input className="form-control" type="number" placeholder="Leave blank if none" value={form.salePrice} onChange={(e) => setForm({ ...form, salePrice: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Stock Quantity</label>
              <input className="form-control" type="number" value={form.stockQuantity} onChange={(e) => setForm({ ...form, stockQuantity: Number(e.target.value) })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Dimensions</label>
              <input className="form-control" value={form.dimensions} onChange={(e) => setForm({ ...form, dimensions: e.target.value })} />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Short Description</label>
            <input className="form-control" value={form.shortDescription} onChange={(e) => setForm({ ...form, shortDescription: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Full Website Description</label>
            <textarea className="form-control" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>

          <div>
            <label className="form-label" style={{ display: 'block', marginBottom: 6 }}>Allowed Materials</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {materials.map((m) => {
                const active = form.allowedMaterials.includes(m.code);
                return (
                  <button type="button" key={m.id} onClick={() => setForm({ ...form, allowedMaterials: toggleArr(form.allowedMaterials, m.code), materialName: form.allowedMaterials[0] || m.code })} className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}>
                    {m.code}
                  </button>
                );
              })}
            </div>
          </div>

          <ProductColorConfigField
            value={form.colorConfig || { mode: 'CUSTOM' }}
            onChange={(colorConfig) => setForm({ ...form, colorConfig })}
          />

          <div>
            <label className="form-label" style={{ display: 'block', marginBottom: 6 }}>Product STL CAD Model (.stl)</label>
            <StlUploadField
              stlFileUrl={form.stlFileUrl || ''}
              onChange={(url) => setForm({ ...form, stlFileUrl: url })}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Primary Image URL</label>
              <input className="form-control" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Gallery Image URLs (one per line)</label>
              <textarea className="form-control" rows={2} value={form.imagesText} onChange={(e) => setForm({ ...form, imagesText: e.target.value })} />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Specifications (Key: Value per line)</label>
            <textarea className="form-control" rows={2} placeholder="Layer Height: 0.16mm&#10;Infill: 25% Gyroid" value={form.specsText} onChange={(e) => setForm({ ...form, specsText: e.target.value })} />
          </div>

          <div>
            <label className="form-label" style={{ display: 'block', marginBottom: 6 }}>Related Products</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {products.filter((x) => x.id !== editId).slice(0, 12).map((x) => {
                const active = form.relatedProductIds.includes(x.id);
                return (
                  <button type="button" key={x.id} onClick={() => setForm({ ...form, relatedProductIds: toggleArr(form.relatedProductIds, x.id) })} className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}>
                    {x.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 18 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
              <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} /> Published
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
              <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} /> Featured
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
              <input type="checkbox" checked={form.stockVisibility} onChange={(e) => setForm({ ...form, stockVisibility: e.target.checked })} /> Show Stock on Website
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" onClick={() => setModalOpen(false)} className="btn btn-secondary">Cancel</button>
            <button type="submit" className="btn btn-primary">Save Website Product</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
