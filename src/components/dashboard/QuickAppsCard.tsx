'use client';

import React, { useState, useEffect } from 'react';
import {
  Plus,
  Pencil,
  ExternalLink,
  Globe,
  Link2,
  Trash2,
  Check,
  LayoutGrid,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import {
  APP_PRESETS,
  DASHBOARD_APPS_STORAGE_KEY,
  DEFAULT_DASHBOARD_APPS,
  normalizeAppUrl,
  type AppPresetId,
  type DashboardAppShortcut,
} from '@/lib/dashboard-apps';
import { apiFetch, emitSettingsUpdated, SETTINGS_UPDATED_EVENT } from '@/lib/live';

function AppBrandIcon({ preset, size = 20 }: { preset: AppPresetId; size?: number }) {
  switch (preset) {
    case 'instagram':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      );
    case 'amazon':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 10.5c0-2.5 2-4 5.5-4s5 1.5 5 4v5.2c0 1 .4 1.6 1 2" />
          <path d="M16.5 12.2c-4.5 0-8 1-8 3.3 0 1.4 1.1 2.2 2.7 2.2 1.8 0 3.3-.9 4.5-2.2" />
          <path d="M3.5 19.2c4.2 2.6 11.5 2.7 16.5.2" />
          <path d="M18.2 17.8l2.2 1.4-.9 2.3" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
          <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'shopify':
    case 'flipkart':
    case 'etsy':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
      );
    case 'drive':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2L2 19h20L12 2z" />
          <path d="M7.5 14h9" />
        </svg>
      );
    case 'website':
      return <Globe size={size} />;
    default:
      return <Link2 size={size} />;
  }
}

function getPresetColor(preset: AppPresetId): string {
  return APP_PRESETS.find((p) => p.id === preset)?.color || '#7C3AED';
}

function normalizeSlots(list: any): DashboardAppShortcut[] {
  if (!Array.isArray(list) || list.length === 0) return DEFAULT_DASHBOARD_APPS;
  return DEFAULT_DASHBOARD_APPS.map((def, idx) => {
    const item = list[idx];
    if (!item || typeof item !== 'object') return def;
    return {
      id: item.id || def.id,
      preset: item.preset || def.preset,
      label: typeof item.label === 'string' && item.label.trim() ? item.label : def.label,
      url: typeof item.url === 'string' ? item.url : '',
      accentColor: typeof item.accentColor === 'string' ? item.accentColor : undefined,
    };
  });
}

export function QuickAppsCard() {
  const [apps, setApps] = useState<DashboardAppShortcut[]>(DEFAULT_DASHBOARD_APPS);
  const [editMode, setEditMode] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [formPreset, setFormPreset] = useState<AppPresetId>('instagram');
  const [formLabel, setFormLabel] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [saving, setSaving] = useState(false);

  // Hydrate from localStorage then /api/settings
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DASHBOARD_APPS_STORAGE_KEY);
      if (saved) {
        setApps(normalizeSlots(JSON.parse(saved)));
      }
    } catch {}

    apiFetch('/api/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.settings?.dashboardApps) {
          const normalized = normalizeSlots(data.settings.dashboardApps);
          setApps(normalized);
          try {
            localStorage.setItem(DASHBOARD_APPS_STORAGE_KEY, JSON.stringify(normalized));
          } catch {}
        }
      })
      .catch(() => {});

    const onSettingsUpdated = (e: Event) => {
      const s = (e as CustomEvent<any>).detail;
      if (s?.dashboardApps) {
        const normalized = normalizeSlots(s.dashboardApps);
        setApps(normalized);
        try {
          localStorage.setItem(DASHBOARD_APPS_STORAGE_KEY, JSON.stringify(normalized));
        } catch {}
      }
    };
    window.addEventListener(SETTINGS_UPDATED_EVENT, onSettingsUpdated);
    return () => window.removeEventListener(SETTINGS_UPDATED_EVENT, onSettingsUpdated);
  }, []);

  const persistApps = async (nextApps: DashboardAppShortcut[]) => {
    setApps(nextApps);
    try {
      localStorage.setItem(DASHBOARD_APPS_STORAGE_KEY, JSON.stringify(nextApps));
    } catch {}
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dashboardApps: nextApps }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        emitSettingsUpdated(data?.settings || { dashboardApps: nextApps });
      }
    } catch (err) {
      console.error('Failed to save quick apps:', err);
    } finally {
      setSaving(false);
    }
  };

  const openEditor = (idx: number) => {
    const slot = apps[idx] || DEFAULT_DASHBOARD_APPS[idx];
    setEditingIndex(idx);
    setFormPreset(slot.preset || 'custom');
    setFormLabel(slot.label === 'Add App' && !slot.url ? '' : slot.label);
    setFormUrl(slot.url || '');
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingIndex === null) return;
    const presetMeta = APP_PRESETS.find((p) => p.id === formPreset);
    const cleanUrl = normalizeAppUrl(formUrl);
    const cleanLabel = formLabel.trim() || presetMeta?.label || 'App';
    const nextApps = apps.map((item, idx) =>
      idx === editingIndex
        ? {
            ...item,
            preset: formPreset,
            label: cleanLabel,
            url: cleanUrl,
            accentColor: presetMeta?.color,
          }
        : item
    );
    await persistApps(nextApps);
    setEditingIndex(null);
  };

  const handleClearSlot = async () => {
    if (editingIndex === null) return;
    const nextApps = apps.map((item, idx) =>
      idx === editingIndex
        ? {
            id: item.id,
            preset: 'custom' as AppPresetId,
            label: 'Add App',
            url: '',
          }
        : item
    );
    await persistApps(nextApps);
    setEditingIndex(null);
  };

  const activePresetMeta = APP_PRESETS.find((p) => p.id === formPreset) || APP_PRESETS[APP_PRESETS.length - 1];

  return (
    <>
      <div className="card quickapps-square-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 12,
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
            <LayoutGrid size={15} color="var(--accent-red)" />
            <span
              style={{
                fontSize: 13.5,
                fontWeight: 700,
                color: 'var(--text-primary)',
                letterSpacing: '-0.01em',
                whiteSpace: 'nowrap',
              }}
            >
              Quick Apps
            </span>
          </div>

          <button
            type="button"
            onClick={() => setEditMode((prev) => !prev)}
            className="btn btn-ghost btn-sm"
            style={{
              padding: '4px 9px',
              fontSize: 11,
              color: editMode ? 'var(--accent-red)' : 'var(--text-muted)',
              backgroundColor: editMode ? 'var(--accent-red-subtle)' : 'transparent',
            }}
            title={editMode ? 'Finish customizing apps' : 'Customize app links'}
          >
            {editMode ? (
              <>
                <Check size={12} /> Done
              </>
            ) : (
              <>
                <Pencil size={11} /> Edit
              </>
            )}
          </button>
        </div>

        {/* 2x2 Square App Grid */}
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gridTemplateRows: 'repeat(2, minmax(0, 1fr))',
            gap: 10,
            minHeight: 0,
          }}
        >
          {apps.slice(0, 4).map((slot, idx) => {
            const hasUrl = Boolean(slot.url && slot.url.trim());
            const color = slot.accentColor || getPresetColor(slot.preset);

            if (!hasUrl || editMode) {
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => openEditor(idx)}
                  style={{
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    padding: 10,
                    borderRadius: 16,
                    backgroundColor: 'var(--bg-surface-elevated)',
                    border: hasUrl
                      ? '1px solid var(--accent-red-border)'
                      : '1px dashed var(--border-default)',
                    cursor: 'pointer',
                    color: 'var(--text-primary)',
                    transition: 'transform 140ms ease, border-color 140ms ease, background-color 140ms ease',
                    minWidth: 0,
                    minHeight: 0,
                  }}
                  title={hasUrl ? `Edit ${slot.label} link` : `Add link for ${slot.label}`}
                >
                  {editMode && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 6,
                        right: 6,
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        backgroundColor: 'var(--accent-red-subtle)',
                        color: 'var(--accent-red)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Pencil size={10} />
                    </span>
                  )}
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 12,
                      backgroundColor: hasUrl ? `${color}1F` : 'var(--bg-card)',
                      color: hasUrl ? color : 'var(--text-muted)',
                      border: `1px solid ${hasUrl ? `${color}44` : 'var(--border-subtle)'}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {slot.preset === 'custom' && !hasUrl ? (
                      <Plus size={18} />
                    ) : (
                      <AppBrandIcon preset={slot.preset} size={18} />
                    )}
                  </div>
                  <div style={{ textAlign: 'center', minWidth: 0, width: '100%' }}>
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {slot.label}
                    </div>
                    <div
                      style={{
                        fontSize: 9.5,
                        fontWeight: 600,
                        color: 'var(--accent-red)',
                        marginTop: 1,
                      }}
                    >
                      {hasUrl ? 'Edit link' : '+ Add link'}
                    </div>
                  </div>
                </button>
              );
            }

            return (
              <div
                key={slot.id}
                style={{
                  position: 'relative',
                  display: 'flex',
                  minWidth: 0,
                  minHeight: 0,
                }}
              >
                <a
                  href={slot.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="quickapp-tile-link"
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    padding: 10,
                    borderRadius: 16,
                    backgroundColor: 'var(--bg-surface-elevated)',
                    border: '1px solid var(--border-subtle)',
                    textDecoration: 'none',
                    color: 'var(--text-primary)',
                    transition: 'transform 140ms ease, border-color 140ms ease, box-shadow 140ms ease',
                    minWidth: 0,
                    minHeight: 0,
                  }}
                  title={`Open ${slot.label} (${slot.url})`}
                >
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 12,
                      backgroundColor: `${color}22`,
                      color,
                      border: `1px solid ${color}40`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <AppBrandIcon preset={slot.preset} size={19} />
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 3,
                      width: '100%',
                      minWidth: 0,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {slot.label}
                    </span>
                    <ExternalLink size={10} color="var(--text-tertiary)" style={{ flexShrink: 0 }} />
                  </div>
                </a>

                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    openEditor(idx);
                  }}
                  aria-label={`Customize ${slot.label}`}
                  title={`Customize ${slot.label}`}
                  style={{
                    position: 'absolute',
                    top: 6,
                    right: 6,
                    width: 20,
                    height: 20,
                    borderRadius: '50%',
                    border: '1px solid var(--border-subtle)',
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    opacity: 0.78,
                  }}
                >
                  <Pencil size={10} />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Customize App Slot Modal */}
      <Modal
        isOpen={editingIndex !== null}
        onClose={() => setEditingIndex(null)}
        title={`Customize App Slot ${editingIndex !== null ? editingIndex + 1 : ''}`}
        maxWidth="480px"
      >
        <form onSubmit={handleSaveSlot} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label className="form-label" style={{ display: 'block', marginBottom: 8 }}>
              Choose App Preset
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
              {APP_PRESETS.map((preset) => {
                const active = formPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setFormPreset(preset.id);
                      if (!formLabel || APP_PRESETS.some((p) => p.label === formLabel)) {
                        setFormLabel(preset.id === 'custom' ? '' : preset.label);
                      }
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '6px 11px',
                      borderRadius: 'var(--radius-full)',
                      border: active ? `1.5px solid ${preset.color}` : '1px solid var(--border-default)',
                      backgroundColor: active ? `${preset.color}18` : 'var(--bg-surface-elevated)',
                      color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                      fontSize: 11.5,
                      fontWeight: active ? 700 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ color: preset.color, display: 'inline-flex' }}>
                      <AppBrandIcon preset={preset.id} size={13} />
                    </span>
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">App Name</label>
            <input
              type="text"
              className="form-input"
              value={formLabel}
              onChange={(e) => setFormLabel(e.target.value)}
              placeholder={activePresetMeta.label}
              required
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Destination Link (URL)</label>
            <input
              type="text"
              className="form-input"
              value={formUrl}
              onChange={(e) => setFormUrl(e.target.value)}
              placeholder={activePresetMeta.placeholder}
              required
            />
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Example: instagram.com/layers3d, amazon.in/..., or https://yourwebsite.com
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingTop: 6 }}>
            <button
              type="button"
              onClick={handleClearSlot}
              disabled={saving}
              className="btn btn-ghost btn-sm"
              style={{ color: 'var(--status-danger)' }}
            >
              <Trash2 size={13} /> Clear Link
            </button>

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" onClick={() => setEditingIndex(null)} className="btn btn-secondary btn-sm">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn btn-primary btn-sm">
                <Check size={13} /> {saving ? 'Saving...' : 'Save Link'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </>
  );
}
