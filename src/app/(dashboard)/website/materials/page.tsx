'use client';

import React, { useEffect, useState } from 'react';
import { Palette, Plus, Check, X, RefreshCw, CheckCircle2, Layers } from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { BAMBU_FILAMENT_COLORS, BAMBU_FILAMENT_LINES } from '@/lib/bambu-colors';

export default function WebsiteMaterialsPage() {
  const [materials, setMaterials] = useState<any[]>([]);
  const [colors, setColors] = useState<any[]>([]);
  const [links, setLinks] = useState<any[]>([]);
  const [spools, setSpools] = useState<any[]>([]);
  const [customColorStock, setCustomColorStock] = useState<Record<string, 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK'>>({});
  const [bambuLineFilter, setBambuLineFilter] = useState<string>('PLA Basic');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const [matModal, setMatModal] = useState(false);
  const [matForm, setMatForm] = useState({
    code: '',
    name: '',
    description: '',
    additionalCharge: 0,
    priceMultiplier: 1.0,
    supportsMulticolour: false,
    isAvailable: true,
    isActive: true,
    displayOrder: 0,
    imageUrl: '',
  });

  const [colModal, setColModal] = useState(false);
  const [colForm, setColForm] = useState({
    name: '',
    code: '',
    hexCode: '#171617',
    isMulticolour: false,
    multicolourHexes: '#DC143C, #171617',
    isActive: true,
    displayOrder: 0,
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/website/materials');
      if (res.ok) {
        const d = await res.json();
        setMaterials(d.materials || []);
        setColors(d.colors || []);
        setLinks(d.compatibilityLinks || []);
        setSpools(d.spools || []);
        setCustomColorStock(d.customColorStock || {});
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const isLinked = (materialId: string, colorId: string) => {
    const l = links.find((x) => x.materialId === materialId && x.colorId === colorId);
    return l ? l.isAvailable : false;
  };

  const toggleLink = async (materialId: string, colorId: string) => {
    const current = isLinked(materialId, colorId);
    const res = await fetch('/api/website/materials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'TOGGLE_COMPATIBILITY',
        materialId,
        colorId,
        isAvailable: !current,
      }),
    });
    if (res.ok) {
      fetchData();
      showToast(!current ? 'Combination enabled on website.' : 'Combination disabled on website.');
    }
  };

  const setBambuStock = async (code: string, stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK') => {
    setCustomColorStock((prev) => ({ ...prev, [code]: stockStatus }));
    const res = await fetch('/api/website/materials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'SET_CUSTOM_COLOR_STOCK', code, stockStatus }),
    });
    if (res.ok) {
      showToast(`Updated ${code} stock to ${stockStatus.replace('_', ' ')}.`);
    } else {
      fetchData();
    }
  };

  const saveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/website/materials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'UPSERT_MATERIAL', ...matForm }),
    });
    if (res.ok) {
      setMatModal(false);
      fetchData();
      showToast(`Material ${matForm.code} saved.`);
    }
  };

  const saveColor = async (e: React.FormEvent) => {
    e.preventDefault();
    const hexArr = colForm.isMulticolour
      ? colForm.multicolourHexes.split(',').map((s) => s.trim()).filter(Boolean)
      : null;
    const res = await fetch('/api/website/materials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'UPSERT_COLOR',
        ...colForm,
        multicolourHexes: hexArr,
      }),
    });
    if (res.ok) {
      setColModal(false);
      fetchData();
      showToast(`Colour ${colForm.name} saved.`);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {toast && (
        <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, backgroundColor: 'var(--bg-tooltip)', color: 'var(--text-tooltip)', padding: '12px 18px', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
          <CheckCircle2 size={16} color="#22c55e" /> {toast}
        </div>
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title"><Palette size={24} color="var(--accent-red)" /> Materials, Colours &amp; Compatibility Matrix</h1>
          <p className="page-subtitle">Control supported filaments, colours, multicolour options &amp; valid material-colour combinations</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={fetchData} className="btn btn-secondary btn-sm">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button onClick={() => { setColForm({ name: '', code: '', hexCode: '#171617', isMulticolour: false, multicolourHexes: '#DC143C, #171617', isActive: true, displayOrder: colors.length + 1 }); setColModal(true); }} className="btn btn-secondary btn-sm">
            <Plus size={14} /> Add Colour
          </button>
          <button onClick={() => { setMatForm({ code: '', name: '', description: '', additionalCharge: 0, priceMultiplier: 1.0, supportsMulticolour: false, isAvailable: true, isActive: true, displayOrder: materials.length + 1, imageUrl: '' }); setMatModal(true); }} className="btn btn-primary btn-sm">
            <Plus size={14} /> Add Material
          </button>
        </div>
      </div>

      {/* Materials Table */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title"><Layers size={16} /> Storefront Materials ({materials.length})</h3>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Synced with BOS Filament Spools ({spools.length} spools in inventory)</span>
        </div>
        <div className="table-container" style={{ boxShadow: 'none' }}>
          <table className="data-table">
            <thead>
              <tr><th>Code</th><th>Name</th><th>Extra Charge</th><th>Multiplier</th><th>Multicolour</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              {materials.map((m) => (
                <tr key={m.id}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--accent-red)' }}>{m.code}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{m.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{m.description || '—'}</div>
                  </td>
                  <td>₹{m.additionalCharge}</td>
                  <td>{m.priceMultiplier}×</td>
                  <td>{m.supportsMulticolour ? <StatusBadge status="APPROVED" label="Supported" /> : <StatusBadge status="NEUTRAL" label="Single Only" />}</td>
                  <td><StatusBadge status={m.isActive && m.isAvailable ? 'ACTIVE' : 'INACTIVE'} /></td>
                  <td>
                    <button
                      onClick={() => {
                        setMatForm({
                          code: m.code,
                          name: m.name,
                          description: m.description || '',
                          additionalCharge: m.additionalCharge || 0,
                          priceMultiplier: m.priceMultiplier || 1.0,
                          supportsMulticolour: Boolean(m.supportsMulticolour),
                          isAvailable: Boolean(m.isAvailable),
                          isActive: Boolean(m.isActive),
                          displayOrder: m.displayOrder || 0,
                          imageUrl: m.imageUrl || '',
                        });
                        setMatModal(true);
                      }}
                      className="btn btn-secondary btn-sm"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Compatibility Matrix */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Material × Colour Compatibility Matrix</h3>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Only enabled combinations are selectable by website customers</span>
        </div>
        <div className="table-container" style={{ boxShadow: 'none' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Colour</th>
                {materials.map((m) => (
                  <th key={m.id} style={{ textAlign: 'center' }}>{m.code}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {colors.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: '50%',
                          border: '1px solid var(--border-strong)',
                          background: c.isMulticolour && Array.isArray(c.multicolourHexes) && c.multicolourHexes.length >= 2
                            ? `linear-gradient(135deg, ${c.multicolourHexes[0]} 50%, ${c.multicolourHexes[1]} 50%)`
                            : c.hexCode,
                          flexShrink: 0,
                        }}
                      />
                      <div>
                        <div style={{ fontWeight: 600 }}>{c.name}</div>
                        <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                          {c.hexCode} {c.isMulticolour ? '• Multicolour' : ''}
                        </div>
                      </div>
                    </div>
                  </td>
                  {materials.map((m) => {
                    const enabled = isLinked(m.id, c.id);
                    const disabledMulti = c.isMulticolour && !m.supportsMulticolour;
                    return (
                      <td key={m.id} style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          disabled={disabledMulti}
                          onClick={() => toggleLink(m.id, c.id)}
                          title={disabledMulti ? `${m.code} does not support multicolour` : 'Toggle availability'}
                          className={`btn btn-sm ${enabled ? 'btn-primary' : 'btn-secondary'}`}
                          style={{ minWidth: 40, padding: '5px 10px', opacity: disabledMulti ? 0.35 : 1 }}
                        >
                          {enabled ? <Check size={14} /> : <X size={14} />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bambu Lab Custom Colour Stock Availability (Syncs to Website Custom Print) */}
      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3 className="card-title"><Palette size={16} color="var(--accent-red)" /> Custom Colour Stock Availability (Bambu Lab)</h3>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Updates live In Stock / Low Stock / Out of Stock status on the Website Custom Print page</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {BAMBU_FILAMENT_LINES.map((line) => (
              <button
                key={line}
                type="button"
                onClick={() => setBambuLineFilter(line)}
                className={`btn btn-sm ${bambuLineFilter === line ? 'btn-primary' : 'btn-secondary'}`}
              >
                {line}
              </button>
            ))}
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(235px, 1fr))', gap: 10 }}>
          {BAMBU_FILAMENT_COLORS.filter((c) => c.line === bambuLineFilter).map((sw) => {
            const status = customColorStock[sw.code] || 'IN_STOCK';
            return (
              <div
                key={sw.code}
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <span
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        backgroundColor: sw.hex,
                        border: '1px solid var(--border-strong)',
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sw.name}</div>
                      <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontFamily: 'monospace' }}>{sw.code}</div>
                    </div>
                  </div>
                  <StatusBadge
                    status={status === 'IN_STOCK' ? 'APPROVED' : status === 'LOW_STOCK' ? 'WARNING' : 'REJECTED'}
                    label={status === 'IN_STOCK' ? 'In Stock' : status === 'LOW_STOCK' ? 'Low' : 'Out'}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                  {(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setBambuStock(sw.code, st)}
                      className={`btn btn-sm ${status === st ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ fontSize: 10.5, padding: '4px 6px' }}
                    >
                      {st === 'IN_STOCK' ? 'In Stock' : st === 'LOW_STOCK' ? 'Low' : 'Out'}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Material Modal */}
      <Modal isOpen={matModal} onClose={() => setMatModal(false)} title="Save Storefront Material">
        <form onSubmit={saveMaterial} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Code *</label>
              <input className="form-control" required placeholder="PLA, PETG, ABS..." value={matForm.code} onChange={(e) => setMatForm({ ...matForm, code: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Display Name *</label>
              <input className="form-control" required value={matForm.name} onChange={(e) => setMatForm({ ...matForm, name: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Additional Charge (₹)</label>
              <input className="form-control" type="number" value={matForm.additionalCharge} onChange={(e) => setMatForm({ ...matForm, additionalCharge: Number(e.target.value) })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Price Multiplier</label>
              <input className="form-control" type="number" step="0.05" value={matForm.priceMultiplier} onChange={(e) => setMatForm({ ...matForm, priceMultiplier: Number(e.target.value) })} />
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Description</label>
            <textarea className="form-control" rows={2} value={matForm.description} onChange={(e) => setMatForm({ ...matForm, description: e.target.value })} />
          </div>
          <div style={{ display: 'flex', gap: 18 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
              <input type="checkbox" checked={matForm.supportsMulticolour} onChange={(e) => setMatForm({ ...matForm, supportsMulticolour: e.target.checked })} />
              Supports Multicolour
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
              <input type="checkbox" checked={matForm.isAvailable} onChange={(e) => setMatForm({ ...matForm, isAvailable: e.target.checked })} />
              Available
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
              <input type="checkbox" checked={matForm.isActive} onChange={(e) => setMatForm({ ...matForm, isActive: e.target.checked })} />
              Active on Website
            </label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" onClick={() => setMatModal(false)} className="btn btn-secondary">Cancel</button>
            <button type="submit" className="btn btn-primary">Save Material</button>
          </div>
        </form>
      </Modal>

      {/* Colour Modal */}
      <Modal isOpen={colModal} onClose={() => setColModal(false)} title="Save Colour Option">
        <form onSubmit={saveColor} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Colour Name *</label>
              <input className="form-control" required value={colForm.name} onChange={(e) => setColForm({ ...colForm, name: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Hex Code</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input type="color" value={colForm.hexCode} onChange={(e) => setColForm({ ...colForm, hexCode: e.target.value })} style={{ width: 42, height: 38, border: 'none', background: 'transparent' }} />
                <input className="form-control" value={colForm.hexCode} onChange={(e) => setColForm({ ...colForm, hexCode: e.target.value })} />
              </div>
            </div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
            <input type="checkbox" checked={colForm.isMulticolour} onChange={(e) => setColForm({ ...colForm, isMulticolour: e.target.checked })} />
            Multicolour Swatch
          </label>
          {colForm.isMulticolour && (
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Multicolour Hexes (comma separated)</label>
              <input className="form-control" value={colForm.multicolourHexes} onChange={(e) => setColForm({ ...colForm, multicolourHexes: e.target.value })} />
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" onClick={() => setColModal(false)} className="btn btn-secondary">Cancel</button>
            <button type="submit" className="btn btn-primary">Save Colour</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
