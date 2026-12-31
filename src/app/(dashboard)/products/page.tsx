'use client';

import { useLiveRefresh } from '@/lib/live';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Box,
  Plus,
  ArrowRight,
  Clock,
  Disc,
  DollarSign,
  TrendingUp,
  FileCode,
  Tag,
  Edit2,
  Trash2,
  LayoutGrid,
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
import { normalizeProductColorConfig } from '@/lib/bambu-colors';
import { ProductColorConfigField } from '@/components/products/ProductColorConfigField';
import { StlUploadField } from '@/components/products/StlUploadField';

export default function ProductsCataloguePage() {
  const router = useRouter();
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editFormData, setEditFormData] = useState<any>({});
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [materialFilter, setMaterialFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateRange, setDateRange] = useState('ALL');
  const [viewMode, setViewMode] = useState<'cards' | 'folder' | 'table'>('cards');

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/products', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setProducts(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  // Keep all KPI cards, tables, and operational statuses live
  useLiveRefresh(() => {
    void fetchProducts();
  }, { intervalMs: 15000, refreshOnFocus: true });

  const totalProducts = products.length;
  const avgMargin =
    totalProducts > 0
      ? Math.round(products.reduce((sum, p) => sum + (p.estimatedMargin || 0), 0) / totalProducts)
      : 0;

  const materialsList = Array.from(new Set(products.map((p) => p.materialName).filter(Boolean))) as string[];

  const filteredProducts = products.filter((p) => {
    const matchCat = categoryFilter === 'ALL' || p.category?.toLowerCase().includes(categoryFilter.toLowerCase());
    const matchMat = materialFilter === 'ALL' || (p.materialName || 'PLA') === materialFilter;
    const matchStatus = statusFilter === 'ALL' || (p.status || 'ACTIVE') === statusFilter;
    const matchDate = matchesDateRange(p.createdAt || p.updatedAt, dateRange);
    return matchCat && matchMat && matchStatus && matchDate;
  });

  const handleOpenEditProduct = (product: any) => {
    const activeVersion = product.versions?.find((v: any) => v.active) || product.versions?.[0];
    setEditFormData({
      id: product.id,
      name: product.name || '',
      sku: product.sku || '',
      category: product.category || '',
      materialName: product.materialName || '',
      status: product.status || 'ACTIVE',
      sellingPrice: product.sellingPrice || 0,
      productionCost: product.productionCost || 0,
      standardPrintTimeHours: product.standardPrintTimeHours || 0,
      standardFilamentGrams: product.standardFilamentGrams || 0,
      description: product.description || '',
      stlFileUrl: activeVersion?.stlFileUrl || '',
      stlFileName: '',
      stlFileSize: 0,
      colorConfig: normalizeProductColorConfig(product.specifications, product.colorOptions),
    });
    setIsEditModalOpen(true);
  };

  const handleUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`/api/products/${editFormData.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editFormData),
      });
      if (res.ok) {
        setIsEditModalOpen(false);
        fetchProducts();
      } else {
        alert('Failed to update product');
      }
    } catch (err) {
      console.error(err);
      alert('Error updating product');
    }
  };

  const performDeleteProduct = async (id: string) => {
    try {
      const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchProducts();
      } else {
        alert('Failed to delete product. It may have associated order items or print jobs.');
      }
    } catch (err) {
      console.error(err);
      alert('Error deleting product');
    }
  };

  const handleDeleteProduct = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete product "${name}"? This action cannot be undone.`)) return;
    await performDeleteProduct(id);
  };

  const columns: Column<any>[] = [
    {
      key: 'sku',
      header: 'SKU',
      render: (item) => (
        <Link
          href={`/products/${item.id}`}
          style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--accent-red)', textDecoration: 'none' }}
        >
          {item.sku}
        </Link>
      ),
      sortable: true,
      width: '140px',
    },
    {
      key: 'name',
      header: 'Product Name / Category',
      render: (item) => (
        <div>
          <Link
            href={`/products/${item.id}`}
            style={{ fontWeight: 600, color: 'var(--text-primary)', textDecoration: 'none' }}
          >
            {item.name}
          </Link>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.category || 'Standard Part'}</div>
        </div>
      ),
      sortable: true,
    },
    {
      key: 'currentVersion',
      header: 'Revision',
      render: (item) => (
        <span
          style={{
            backgroundColor: 'var(--bg-surface-elevated)',
            border: '1px solid var(--border-default)',
            padding: '2px 8px',
            borderRadius: 'var(--radius-sm)',
            fontSize: 11,
            fontWeight: 700,
            fontFamily: 'monospace',
          }}
        >
          v{item.currentVersion}
        </span>
      ),
      width: '90px',
    },
    {
      key: 'materialName',
      header: 'Material & Slicer',
      render: (item) => (
        <div>
          <span className="badge badge-neutral" style={{ fontSize: 10.5 }}>
            {item.materialName || 'PLA'}
          </span>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
            {item.standardPrintTimeHours}h &bull; {item.standardFilamentGrams}g
          </div>
        </div>
      ),
      sortable: true,
    },
    {
      key: 'productionCost',
      header: 'Cost / Price',
      render: (item) => (
        <div style={{ fontSize: 12 }}>
          <div style={{ color: 'var(--text-muted)' }}>Cost: {formatCurrency(item.productionCost)}</div>
          <div style={{ fontWeight: 700, fontFamily: 'monospace' }}>
            Sell: {formatCurrency(item.sellingPrice)}
          </div>
        </div>
      ),
      sortable: true,
      width: '120px',
    },
    {
      key: 'estimatedMargin',
      header: 'Margin %',
      render: (item) => (
        <span
          style={{
            fontWeight: 700,
            color: item.estimatedMargin >= 50 ? 'var(--status-success)' : 'var(--text-primary)',
          }}
        >
          {item.estimatedMargin}%
        </span>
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
      header: 'Actions',
      render: (item) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Link
            href={`/products/${item.id}`}
            className="btn btn-secondary btn-sm"
            style={{ fontSize: 11, padding: '4px 8px' }}
            title="Specs & CAD"
          >
            Specs <ArrowRight size={11} />
          </Link>
          <button
            onClick={() => handleOpenEditProduct(item)}
            className="btn btn-secondary btn-sm"
            style={{ padding: '4px 6px', color: 'var(--text-secondary)' }}
            title="Edit Product"
          >
            <Edit2 size={13} />
          </button>
          <HoldButton
            size="xs"
            holdTime={1100}
            doneLabel="Deleted"
            title="Hold to delete product"
            icon={<Trash2 size={12} />}
            onHold={() => performDeleteProduct(item.id)}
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
            <Box size={22} color="var(--accent-red)" /> Product & CAD Master
          </h1>
          <p className="page-subtitle">
            Engineering SKU Registry &bull; Manufacturing Presets &bull; Revision History &bull; CAD Assets
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="pill-group">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`pill-btn ${viewMode === 'cards' ? 'active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <LayoutGrid size={13} /> Spec Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('folder')}
              className={`pill-btn ${viewMode === 'folder' ? 'active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <FolderOpen size={13} /> CAD Folders
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`pill-btn ${viewMode === 'table' ? 'active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <List size={13} /> Table
            </button>
          </div>
          <Link href="/products/new" className="btn btn-primary btn-sm">
            <Plus size={15} /> Create New Product
          </Link>
        </div>
      </div>

      {/* KPIs */}
      <div className="kpi-grid">
        <KPICard
          label="Total Active SKUs"
          value={totalProducts}
          subtext="Standard & custom product lines"
          icon={Box}
        />
        <KPICard
          label="Average Product Margin"
          value={`${avgMargin}%`}
          subtext="Gross margin across catalog"
          icon={TrendingUp}
          accentColor="var(--status-success)"
        />
        <KPICard
          label="Functional Engineering Parts"
          value={products.filter((p) => p.category?.toLowerCase().includes('functional')).length}
          subtext="PA-CF, PETG & high-temp parts"
          icon={FileCode}
          accentColor="var(--status-purple)"
        />
        <KPICard
          label="Standard Print Time"
          value={`${(
            products.reduce((sum, p) => sum + (p.standardPrintTimeHours || 0), 0) / (totalProducts || 1)
          ).toFixed(1)}h avg`}
          subtext="Per standard manufactured unit"
          icon={Clock}
        />
      </div>

      {/* Filter Tabs + Attribute Filters */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
        <div className="tabs-container" style={{ marginBottom: 0 }}>
          {['ALL', 'Functional', 'Robotics', 'Aesthetic', 'Prototype', 'Custom'].map((cat) => (
            <button
              key={cat}
              className={`tab-btn ${categoryFilter === cat ? 'active' : ''}`}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat === 'ALL' ? 'All Products' : cat}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <GlideSelect
            size="sm"
            value={materialFilter}
            onChange={(val) => setMaterialFilter(val)}
            options={[
              { value: 'ALL', label: 'All Materials' },
              ...materialsList.map((m) => ({ value: m, label: m })),
            ]}
            ariaLabel="Filter products by material"
          />
          <GlideSelect
            size="sm"
            value={statusFilter}
            onChange={(val) => setStatusFilter(val)}
            options={[
              { value: 'ALL', label: 'All Statuses' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'PROTOTYPE', label: 'Prototype' },
              { value: 'DISCONTINUED', label: 'Discontinued' },
            ]}
            ariaLabel="Filter products by status"
          />
          <GlideSelect
            size="sm"
            value={dateRange}
            onChange={(val) => setDateRange(val)}
            options={DATE_RANGE_OPTIONS}
            ariaLabel="Filter products by date"
          />
        </div>
      </div>

      {/* Spec Cards or DataTable */}
      {viewMode === 'cards' ? (
        <div className="mobile-2col-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
          {filteredProducts.map((item) => (
            <div key={item.id} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <Link href={`/products/${item.id}`} style={{ fontWeight: 700, fontFamily: 'monospace', fontSize: 12, color: 'var(--accent-red)', textDecoration: 'none' }}>
                    {item.sku}
                  </Link>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="badge badge-neutral">v{item.currentVersion}</span>
                    <StatusBadge status={item.status} />
                  </div>
                </div>
                <Link href={`/products/${item.id}`} style={{ fontSize: 15.5, fontWeight: 700, color: 'var(--text-primary)', textDecoration: 'none', display: 'block' }}>
                  {item.name}
                </Link>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{item.category || 'Standard Part'}</div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <span className="badge badge-neutral">{item.materialName || 'PLA'}</span>
                <span className="badge badge-info">{item.standardPrintTimeHours}h print</span>
                <span className="badge badge-purple">{item.standardFilamentGrams}g</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTop: '1px solid var(--border-subtle)' }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)' }}>{formatCurrency(item.sellingPrice)}</div>
                  <div style={{ fontSize: 11, color: 'var(--status-success)', fontWeight: 600 }}>{item.estimatedMargin}% margin &bull; Cost {formatCurrency(item.productionCost)}</div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <Link href={`/products/${item.id}`} className="btn btn-secondary btn-sm">Specs</Link>
                  <button onClick={() => handleOpenEditProduct(item)} className="btn btn-ghost btn-sm" style={{ padding: '5px 8px' }} title="Edit">
                    <Edit2 size={13} />
                  </button>
                  <HoldButton
                    size="xs"
                    holdTime={1100}
                    doneLabel="Deleted"
                    title="Hold to delete product"
                    icon={<Trash2 size={12} />}
                    onHold={() => performDeleteProduct(item.id)}
                  >
                    Del
                  </HoldButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : viewMode === 'folder' ? (
        <FolderDeck
          folderSize={1.22}
          variant="glass"
          emptyMessage="No products match the selected category filter."
          groups={(() => {
            const cats = Array.from(new Set(filteredProducts.map((p) => p.category || 'Standard Part')));
            return cats.map((cat, idx) => ({
              id: cat,
              label: `${cat} (${filteredProducts.filter((p) => (p.category || 'Standard Part') === cat).length})`,
              color: ['#DC143C', '#2563EB', '#059669', '#D97706', '#7C3AED'][idx % 5],
              records: filteredProducts
                .filter((p) => (p.category || 'Standard Part') === cat)
                .map((p) => ({
                  id: p.id,
                  code: `${p.sku} • v${p.currentVersion}`,
                  title: p.name,
                  subtitle: `${p.category || 'Standard Part'} • ${p.materialName || 'PLA'}`,
                  badge: p.status,
                  secondaryBadge: `v${p.currentVersion}`,
                  details: [
                    { label: 'Print / Mass', value: `${p.standardPrintTimeHours}h • ${p.standardFilamentGrams}g` },
                    { label: 'Prod. Cost', value: formatCurrency(p.productionCost || 0) },
                  ],
                  progress: {
                    percent: Math.min(100, Math.max(0, p.estimatedMargin || 0)),
                    color: (p.estimatedMargin || 0) >= 40 ? '#059669' : '#D97706',
                    label: 'Gross Margin',
                  },
                  metricPrimary: formatCurrency(p.sellingPrice),
                  metricSecondary: `${p.estimatedMargin}% margin`,
                  accent: 'var(--accent-red)',
                  actions: [
                    { label: 'Specs', variant: 'primary' as const, onClick: () => router.push(`/products/${p.id}`) },
                    { label: 'Edit', variant: 'secondary' as const, onClick: () => handleOpenEditProduct(p) },
                    { label: 'Del', variant: 'danger' as const, onClick: () => handleDeleteProduct(p.id, p.name) },
                  ],
                  onOpen: () => handleOpenEditProduct(p),
                })),
            }));
          })()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={filteredProducts}
          searchPlaceholder="Search products by SKU, name, category, material..."
          searchKeys={['sku', 'name', 'category', 'materialName']}
          pageSize={10}
        />
      )}

      {/* Edit Product Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Product & Specs"
      >
        <form onSubmit={handleUpdateProduct} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Product Name *</label>
              <input
                type="text"
                className="input"
                required
                value={editFormData.name || ''}
                onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                style={{ width: '100%', marginTop: 4 }}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>SKU *</label>
              <input
                type="text"
                className="input"
                required
                value={editFormData.sku || ''}
                onChange={(e) => setEditFormData({ ...editFormData, sku: e.target.value })}
                style={{ width: '100%', marginTop: 4, fontFamily: 'monospace' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Category</label>
              <input
                type="text"
                className="input"
                value={editFormData.category || ''}
                onChange={(e) => setEditFormData({ ...editFormData, category: e.target.value })}
                placeholder="e.g. Functional, Robotics"
                style={{ width: '100%', marginTop: 4 }}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Material</label>
              <input
                type="text"
                className="input"
                value={editFormData.materialName || ''}
                onChange={(e) => setEditFormData({ ...editFormData, materialName: e.target.value })}
                placeholder="e.g. PAHT-CF, PETG"
                style={{ width: '100%', marginTop: 4 }}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Status</label>
              <select
                className="input"
                value={editFormData.status || 'ACTIVE'}
                onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                style={{ width: '100%', marginTop: 4 }}
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="DEVELOPMENT">DEVELOPMENT</option>
                <option value="DISCONTINUED">DISCONTINUED</option>
                <option value="PROTOTYPE">PROTOTYPE</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Production Cost (₹)</label>
              <input
                type="number"
                step="0.01"
                className="input"
                value={editFormData.productionCost || ''}
                onChange={(e) => setEditFormData({ ...editFormData, productionCost: parseFloat(e.target.value) || 0 })}
                style={{ width: '100%', marginTop: 4 }}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Selling Price (₹)</label>
              <input
                type="number"
                step="0.01"
                className="input"
                value={editFormData.sellingPrice || ''}
                onChange={(e) => setEditFormData({ ...editFormData, sellingPrice: parseFloat(e.target.value) || 0 })}
                style={{ width: '100%', marginTop: 4 }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Print Time (Hours)</label>
              <input
                type="number"
                step="0.1"
                className="input"
                value={editFormData.standardPrintTimeHours || ''}
                onChange={(e) => setEditFormData({ ...editFormData, standardPrintTimeHours: parseFloat(e.target.value) || 0 })}
                style={{ width: '100%', marginTop: 4 }}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Filament Weight (Grams)</label>
              <input
                type="number"
                step="1"
                className="input"
                value={editFormData.standardFilamentGrams || ''}
                onChange={(e) => setEditFormData({ ...editFormData, standardFilamentGrams: parseFloat(e.target.value) || 0 })}
                style={{ width: '100%', marginTop: 4 }}
              />
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Description / Notes</label>
            <textarea
              className="input"
              rows={3}
              value={editFormData.description || ''}
              onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
              style={{ width: '100%', marginTop: 4, resize: 'vertical' }}
            />
          </div>

          <ProductColorConfigField
            value={editFormData.colorConfig || { mode: 'CUSTOM' }}
            onChange={(colorConfig) => setEditFormData({ ...editFormData, colorConfig })}
          />

          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
              Product STL CAD File (.stl)
            </label>
            <StlUploadField
              stlFileUrl={editFormData.stlFileUrl || ''}
              onChange={(url, meta) =>
                setEditFormData({
                  ...editFormData,
                  stlFileUrl: url,
                  stlFileName: meta?.filename || '',
                  stlFileSize: meta?.size || 0,
                })
              }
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
