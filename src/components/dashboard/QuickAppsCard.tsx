'use client';

import React, { useState, useEffect } from 'react';
import {
  Plus,
  Pencil,
  ExternalLink,
  Globe,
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

function getDomainFromUrl(url: string): string | null {
  try {
    const normalized = normalizeAppUrl(url);
    if (!normalized) return null;
    const parsed = new URL(normalized);
    return parsed.hostname || null;
  } catch {
    return null;
  }
}

function getFaviconUrl(url: string): string | null {
  const host = getDomainFromUrl(url);
  if (!host) return null;
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
}

function BrandLogoSvg({ preset, size = 24, fill = false }: { preset: AppPresetId; size?: number; fill?: boolean }) {
  const w = fill ? '100%' : size;
  const h = fill ? '100%' : size;
  switch (preset) {
    case 'instagram':
      return (
        <svg width={w} height={h} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="ig-grad" x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F58529" />
              <stop offset="35%" stopColor="#DD2A7B" />
              <stop offset="70%" stopColor="#8134AF" />
              <stop offset="100%" stopColor="#515BD4" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="20" height="20" rx="6" fill="url(#ig-grad)" />
          <rect x="6.2" y="6.2" width="11.6" height="11.6" rx="3.6" stroke="#FFFFFF" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="2.8" stroke="#FFFFFF" strokeWidth="1.8" />
          <circle cx="15.7" cy="8.3" r="0.9" fill="#FFFFFF" />
        </svg>
      );
    case 'amazon':
      return (
        <svg width={w} height={h} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="6" fill="#232F3E" />
          <path
            d="M14.7 13.7c-.8.8-1.9 1.2-3 1.2-1.4 0-2.3-.7-2.3-1.8 0-1.4 1.2-2.2 3.3-2.3h1.3v.6c0 .9-.1 1.7.7 2.3Zm-1.2-4.6c-1.8 0-3.3.7-3.9 2.2l1.6.5c.3-.8 1-1.2 2-1.2 1 0 1.6.5 1.6 1.3v.3h-1.3c-2.8.1-4.7 1.1-4.7 3.2 0 1.8 1.4 3 3.4 3 1.3 0 2.4-.5 3.1-1.4.2.5.5.9 1 1.2l1.3-1c-.5-.5-.7-1-.7-1.9v-3c0-2.2-1.3-3.2-3.4-3.2Z"
            fill="#FFFFFF"
          />
          <path
            d="M6.2 17.5c3.4 2.1 8.3 2.2 11.7.2"
            stroke="#FF9900"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path d="M16.9 16.5l1.8.8-.6 1.9" stroke="#FF9900" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg width={w} height={h} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="6" fill="#25D366" />
          <path
            d="M12 6a5.8 5.8 0 0 0-5 8.7L6.2 18l3.4-.9A5.8 5.8 0 1 0 12 6Z"
            stroke="#FFFFFF"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M9.8 9.6c.2-.3.5-.3.7 0l.6.9c.1.2.1.4 0 .6l-.4.4c.4.8 1 1.4 1.8 1.8l.4-.4c.2-.1.4-.1.6 0l.9.6c.2.2.3.5.1.7-.4.5-1 .8-1.7.7-1.9-.3-3.5-1.9-3.8-3.8-.1-.6.2-1.2.8-1.5Z"
            fill="#FFFFFF"
          />
        </svg>
      );
    case 'youtube':
      return (
        <svg width={w} height={h} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="2" y="4.5" width="20" height="15" rx="4.5" fill="#FF0000" />
          <polygon points="10,9 16,12 10,15" fill="#FFFFFF" />
        </svg>
      );
    case 'shopify':
      return (
        <svg width={w} height={h} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M5.5 7.5L7 20h10l1.5-12.5H5.5Z" fill="#95BF47" />
          <path d="M9 7.5a3 3 0 0 1 6 0" stroke="#5E8E3E" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12.8 11.4c-.9-.4-1.8-.1-1.8.6 0 1 2 .8 2 2.2 0 .9-.8 1.5-1.9 1.5-.7 0-1.4-.2-1.9-.6l.5-1c.4.3.9.5 1.3.5.5 0 .8-.2.8-.5 0-.8-2-.6-2-2.1 0-.9.8-1.6 2-1.6.6 0 1.2.2 1.6.4l-.6.6Z" fill="#FFFFFF" />
        </svg>
      );
    case 'flipkart':
      return (
        <svg width={w} height={h} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="6" fill="#2874F0" />
          <path d="M7.5 8h9l-1 10.5h-7L7.5 8Z" fill="#FFE500" />
          <path d="M10.5 11.2h3.2m-3.2 0v4.3m0-2.2h2.4" stroke="#2874F0" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'etsy':
      return (
        <svg width={w} height={h} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="6" fill="#F1641E" />
          <path d="M15.2 8.2H9.6v3.4h4.5v1.5H9.6v3.4h5.6V18H8V6.7h7.2v1.5Z" fill="#FFFFFF" />
        </svg>
      );
    case 'drive':
      return (
        <svg width={w} height={h} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M9.5 4h5l5.5 9.5h-5L9.5 4Z" fill="#FBBC04" />
          <path d="M4 13.5L9.5 4l2.5 4.3L6.5 17.8 4 13.5Z" fill="#0F9D58" />
          <path d="M6.5 17.8l2.5-4.3h11L17.5 17.8H6.5Z" fill="#4285F4" />
        </svg>
      );
    case 'website':
      return (
        <svg width={w} height={h} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="6" fill="#2563EB" />
          <circle cx="12" cy="12" r="5.5" stroke="#FFFFFF" strokeWidth="1.6" />
          <ellipse cx="12" cy="12" rx="2.5" ry="5.5" stroke="#FFFFFF" strokeWidth="1.4" />
          <line x1="6.7" y1="12" x2="17.3" y2="12" stroke="#FFFFFF" strokeWidth="1.4" />
        </svg>
      );
    default:
      return (
        <svg width={w} height={h} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="6" fill="#7C3AED" />
          <circle cx="12" cy="12" r="5" stroke="#FFFFFF" strokeWidth="1.6" />
          <path d="M7.5 12h9M12 7.5a7 7 0 0 1 0 9M12 7.5a7 7 0 0 0 0 9" stroke="#FFFFFF" strokeWidth="1.3" />
        </svg>
      );
  }
}

function AppLogoDisplay({
  preset,
  url,
  label,
  size = 26,
  fill = false,
  failedMap,
  onFaviconError,
}: {
  preset: AppPresetId;
  url: string;
  label: string;
  size?: number;
  fill?: boolean;
  failedMap: Record<string, boolean>;
  onFaviconError: (key: string) => void;
}) {
  const faviconUrl = url ? getFaviconUrl(url) : null;
  const key = `${preset}:${url}`;

  if (faviconUrl && !failedMap[key]) {
    return (
      <img
        src={faviconUrl}
        alt={`${label} logo`}
        onError={() => onFaviconError(key)}
        style={{
          width: fill ? '82%' : size,
          height: fill ? '82%' : size,
          objectFit: 'contain',
          borderRadius: 10,
          display: 'block',
        }}
      />
    );
  }

  return <BrandLogoSvg preset={preset} size={size} fill={fill} />;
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

interface QuickAppsCardProps {
  embedded?: boolean;
  headerExtra?: React.ReactNode;
}

export function QuickAppsCard({ embedded = false, headerExtra }: QuickAppsCardProps) {
  const [apps, setApps] = useState<DashboardAppShortcut[]>(DEFAULT_DASHBOARD_APPS);
  const [editMode, setEditMode] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [formPreset, setFormPreset] = useState<AppPresetId>('instagram');
  const [formLabel, setFormLabel] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [failedFavicons, setFailedFavicons] = useState<Record<string, boolean>>({});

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

  const markFaviconFailed = (key: string) => {
    setFailedFavicons((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const activePresetMeta = APP_PRESETS.find((p) => p.id === formPreset) || APP_PRESETS[APP_PRESETS.length - 1];

  return (
    <>
      <div
        className={embedded ? '' : 'card quickapps-square-card'}
        style={
          embedded
            ? {
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                minHeight: 0,
              }
            : undefined
        }
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 14,
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <LayoutGrid size={16} color="var(--accent-red)" />
            <span
              style={{
                fontSize: 15.5,
                fontWeight: 700,
                color: 'var(--text-primary)',
                letterSpacing: '-0.01em',
                whiteSpace: 'nowrap',
              }}
            >
              Quick Apps
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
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
            {headerExtra}
          </div>
        </div>

        {/* Centered Square 2x2 App Grid */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 0,
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: embedded ? 296 : '100%',
              aspectRatio: '1 / 1',
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gridTemplateRows: 'repeat(2, minmax(0, 1fr))',
              gap: 11,
            }}
          >
            {apps.slice(0, 4).map((slot, idx) => {
              const hasUrl = Boolean(slot.url && slot.url.trim());
              const color = slot.accentColor || getPresetColor(slot.preset);
              const isEmptyCustom = !hasUrl && slot.preset === 'custom';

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
                      justifyContent: 'space-between',
                      gap: 5,
                      padding: '8px 8px 7px',
                      borderRadius: 18,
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
                          zIndex: 2,
                        }}
                      >
                        <Pencil size={10} />
                      </span>
                    )}
                    <div
                      style={{
                        flex: '1 1 0',
                        minHeight: 0,
                        aspectRatio: '1 / 1',
                        maxWidth: '100%',
                        borderRadius: 16,
                        backgroundColor: isEmptyCustom ? 'var(--bg-card)' : '#FFFFFF',
                        color: 'var(--text-muted)',
                        border: `1px solid ${hasUrl ? `${color}44` : 'var(--border-subtle)'}`,
                        boxShadow: isEmptyCustom ? 'none' : '0 4px 12px rgba(0, 0, 0, 0.1)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                        padding: isEmptyCustom ? 0 : 4,
                      }}
                    >
                      {isEmptyCustom ? (
                        <Plus size={36} />
                      ) : hasUrl ? (
                        <AppLogoDisplay
                          preset={slot.preset}
                          url={slot.url}
                          label={slot.label}
                          fill
                          failedMap={failedFavicons}
                          onFaviconError={markFaviconFailed}
                        />
                      ) : (
                        <BrandLogoSvg preset={slot.preset} fill />
                      )}
                    </div>
                    <div style={{ textAlign: 'center', minWidth: 0, width: '100%', flexShrink: 0 }}>
                      <div
                        style={{
                          fontSize: 11.5,
                          fontWeight: 700,
                          lineHeight: 1.15,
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
                          lineHeight: 1.15,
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
                      justifyContent: 'space-between',
                      gap: 5,
                      padding: '8px 8px 7px',
                      borderRadius: 18,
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
                        flex: '1 1 0',
                        minHeight: 0,
                        aspectRatio: '1 / 1',
                        maxWidth: '100%',
                        borderRadius: 16,
                        backgroundColor: '#FFFFFF',
                        border: '1px solid var(--border-subtle)',
                        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                        padding: 4,
                      }}
                    >
                      <AppLogoDisplay
                        preset={slot.preset}
                        url={slot.url}
                        label={slot.label}
                        fill
                        failedMap={failedFavicons}
                        onFaviconError={markFaviconFailed}
                      />
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 3,
                        width: '100%',
                        minWidth: 0,
                        flexShrink: 0,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 11.5,
                          fontWeight: 700,
                          lineHeight: 1.2,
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
                      top: 7,
                      right: 7,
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
                      opacity: 0.82,
                    }}
                  >
                    <Pencil size={10} />
                  </button>
                </div>
              );
            })}
          </div>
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
                    <span style={{ display: 'inline-flex', alignItems: 'center' }}>
                      <BrandLogoSvg preset={preset.id} size={15} />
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
            <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5, marginTop: 4 }}>
              <Globe size={11} /> Automatically loads the site&apos;s logo / favicon from your URL.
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
