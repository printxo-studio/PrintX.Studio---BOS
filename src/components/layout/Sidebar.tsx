'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Zap,
  Users,
  UserCheck,
  FileText,
  ShoppingBag,
  Cpu,
  Box,
  Printer,
  Disc,
  Layers,
  ShieldCheck,
  Gauge,
  Sliders,
  FlaskConical,
  Truck,
  CreditCard,
  CheckSquare,
  FolderArchive,
  BarChart3,
  PieChart,
  Settings,
  Pin,
  PinOff,
  Store,
  X,
  Globe,
  Package,
  FolderTree,
  Palette,
  ShoppingCart,
  Heart,
  UploadCloud,
  FileSpreadsheet,
  MessageSquare,
  Megaphone,
  TrendingUp,
} from 'lucide-react';
import { NAVIGATION_MODULES } from '@/lib/constants';
import { SIDEBAR_GROUP_TO_ACCESS } from '@/lib/permissions';
import { useTheme } from './ThemeProvider';
import { apiFetch, useLiveRefresh } from '@/lib/live';

const ICON_MAP: Record<string, any> = {
  LayoutDashboard,
  Zap,
  Users,
  UserCheck,
  FileText,
  ShoppingBag,
  Store,
  Globe,
  Package,
  FolderTree,
  Palette,
  ShoppingCart,
  Heart,
  UploadCloud,
  FileSpreadsheet,
  MessageSquare,
  Megaphone,
  TrendingUp,
  Cpu,
  Box,
  Printer,
  Disc,
  Layers,
  ShieldCheck,
  Gauge,
  Sliders,
  FlaskConical,
  Truck,
  CreditCard,
  CheckSquare,
  FolderArchive,
  BarChart3,
  PieChart,
  Settings,
};

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  pinned?: boolean;
  onTogglePin?: () => void;
}

export function Sidebar({
  mobileOpen = false,
  onCloseMobile,
  pinned = false,
  onTogglePin,
}: SidebarProps) {
  const pathname = usePathname();
  const { theme } = useTheme();
  const [hovered, setHovered] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string>('/logo.png');
  const [userAccess, setUserAccess] = useState<{ role?: string; allowedModules?: string[] }>({});
  const [fleetSummary, setFleetSummary] = useState<{ online: number; total: number } | null>(null);

  const isExpanded = pinned || hovered || mobileOpen;

  // Live farm fleet status for sidebar indicator
  const loadFleetSummary = React.useCallback(async () => {
    try {
      const res = await apiFetch('/api/printers');
      if (!res.ok) return;
      const list = await res.json();
      if (Array.isArray(list)) {
        const online = list.filter((p: any) => p.status !== 'OFFLINE' && p.status !== 'ERROR').length;
        setFleetSummary({ online, total: list.length });
      }
    } catch {}
  }, []);

  useEffect(() => {
    loadFleetSummary();
  }, [loadFleetSummary]);

  useLiveRefresh(loadFleetSummary, { intervalMs: 20000, scopes: ['printers', 'production', 'all'] });

  // Lock background page scroll & allow Escape key when mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile?.();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen, onCloseMobile]);

  // Load and listen for logo updates & user module permissions
  useEffect(() => {
    try {
      const savedLogo = localStorage.getItem('layers3d_custom_logo');
      if (savedLogo) {
        setLogoUrl(savedLogo);
      }
    } catch {}

    apiFetch('/api/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.settings?.logoUrl) {
          setLogoUrl(data.settings.logoUrl);
          try {
            localStorage.setItem('layers3d_custom_logo', data.settings.logoUrl);
          } catch {}
        }
      })
      .catch(() => {});

    apiFetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data?.user) {
          setUserAccess({
            role: data.user.role,
            allowedModules: data.user.allowedModules,
          });
        }
      })
      .catch(() => {});

    const handleLogoChange = (e: any) => {
      const nextUrl = e.detail || '/logo.png';
      setLogoUrl(nextUrl);
      try {
        localStorage.setItem('layers3d_custom_logo', nextUrl);
      } catch {}
    };

    window.addEventListener('printxo:logo-updated', handleLogoChange);
    return () => {
      window.removeEventListener('printxo:logo-updated', handleLogoChange);
    };
  }, []);

  // Filter modules by user accessibility
  const visibleModules = NAVIGATION_MODULES.filter((mod) => {
    if (!userAccess.role || userAccess.role === 'OWNER') return true;
    if (mod.id === 'access' && userAccess.role !== 'ADMIN') return false;
    const allowed = userAccess.allowedModules;
    if (!allowed || allowed.includes('ALL')) return true;
    const groupId = SIDEBAR_GROUP_TO_ACCESS[mod.group] || 'overview';
    return allowed.includes(groupId);
  });

  // Group modules
  const groups: Record<string, typeof NAVIGATION_MODULES> = {};
  visibleModules.forEach((mod) => {
    if (!groups[mod.group]) groups[mod.group] = [];
    groups[mod.group].push(mod);
  });

  return (
    <aside
      className={`floating-dock ${isExpanded ? 'expanded' : ''} ${mobileOpen ? 'sidebar-mobile-open' : ''}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Brand Header */}
      <div
        style={{
          minHeight: 72,
          display: 'flex',
          alignItems: 'center',
          justifyContent: isExpanded ? 'space-between' : 'center',
          padding: isExpanded ? '12px 14px 12px 16px' : '12px 8px',
          borderBottom: '1px solid var(--border-subtle)',
          gap: 8,
          flexShrink: 0,
        }}
      >
        {isExpanded ? (
          <Link
            href="/"
            style={{
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              minWidth: 0,
            }}
          >
            <div
              style={{
                backgroundColor: theme === 'dark' ? '#FFFFFF' : 'transparent',
                borderRadius: 12,
                padding: theme === 'dark' ? '5px 10px' : '2px 4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <img
                src={logoUrl || '/logo.png'}
                alt="LAYERS 3D"
                style={{
                  height: 44,
                  width: 'auto',
                  maxWidth: 150,
                  objectFit: 'contain',
                  display: 'block',
                }}
              />
            </div>
          </Link>
        ) : (
          <Link
            href="/"
            style={{
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 42,
              height: 42,
              borderRadius: 14,
              backgroundColor: '#FFFFFF',
              border: '1px solid var(--border-subtle)',
              boxShadow: 'var(--shadow-sm)',
            }}
            title="LAYERS 3D BOS"
          >
            <img
              src="/logo-icon.png"
              alt="LAYERS 3D"
              style={{
                width: 26,
                height: 26,
                objectFit: 'contain',
                display: 'block',
              }}
            />
          </Link>
        )}

        {isExpanded && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {onTogglePin && (
              <button
                type="button"
                onClick={onTogglePin}
                className="btn btn-ghost btn-sm"
                style={{
                  padding: 6,
                  borderRadius: 999,
                  color: pinned ? 'var(--accent-red)' : 'var(--text-muted)',
                  backgroundColor: pinned ? 'var(--accent-red-subtle)' : 'transparent',
                }}
                title={pinned ? 'Unpin sidebar (auto-collapse on mouse leave)' : 'Pin sidebar open'}
              >
                {pinned ? <PinOff size={14} /> : <Pin size={14} />}
              </button>
            )}
            {mobileOpen && onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                className="btn btn-ghost btn-sm mobile-menu-btn"
                style={{ padding: 6, color: 'var(--text-muted)' }}
                title="Close Menu"
              >
                <X size={16} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Nav Menu */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
          padding: isExpanded ? '14px 10px' : '12px 10px',
        }}
      >
        {Object.entries(groups).map(([groupTitle, modules]) => (
          <div key={groupTitle} style={{ marginBottom: isExpanded ? 16 : 10 }}>
            {isExpanded && (
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                  color: 'var(--text-tertiary)',
                  padding: '2px 10px 6px 10px',
                  whiteSpace: 'nowrap',
                }}
              >
                {groupTitle}
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {modules.map((mod) => {
                const IconComponent = ICON_MAP[mod.icon] || Box;
                const isActive =
                  mod.path === '/'
                    ? pathname === '/'
                    : mod.path === '/website'
                    ? pathname === '/website'
                    : pathname === mod.path || pathname.startsWith(`${mod.path}/`);

                return (
                  <Link
                    key={mod.id}
                    href={mod.path}
                    onClick={() => onCloseMobile && onCloseMobile()}
                    title={!isExpanded ? mod.name : undefined}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 11,
                      padding: isExpanded ? '9px 12px' : '10px 0',
                      justifyContent: isExpanded ? 'flex-start' : 'center',
                      borderRadius: 'var(--radius-sm)',
                      textDecoration: 'none',
                      fontSize: 13,
                      fontWeight: isActive ? 600 : 500,
                      color: isActive ? '#FFFFFF' : 'var(--text-secondary)',
                      backgroundColor: isActive ? 'var(--accent-red)' : 'transparent',
                      boxShadow: isActive ? '0 6px 14px var(--accent-red-glow)' : 'none',
                      transition: 'all var(--transition-fast)',
                      whiteSpace: 'nowrap',
                    }}
                    onMouseEnter={(e) => {
                      if (!isActive) {
                        e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
                        e.currentTarget.style.color = 'var(--text-primary)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isActive) {
                        e.currentTarget.style.backgroundColor = 'transparent';
                        e.currentTarget.style.color = 'var(--text-secondary)';
                      }
                    }}
                  >
                    <IconComponent
                      size={17}
                      color={isActive ? '#FFFFFF' : 'var(--text-muted)'}
                      style={{ flexShrink: 0 }}
                    />
                    {isExpanded && <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{mod.name}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Footer / Studio Online Status */}
      <div
        style={{
          padding: isExpanded ? '12px 14px' : '12px 8px',
          borderTop: '1px solid var(--border-subtle)',
          backgroundColor: 'var(--bg-surface-elevated)',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          justifyContent: isExpanded ? 'flex-start' : 'center',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 10,
            backgroundColor: 'var(--accent-red-subtle)',
            color: 'var(--accent-red)',
            border: '1px solid var(--accent-red-border)',
            fontSize: 10.5,
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            letterSpacing: '0.03em',
            position: 'relative',
          }}
        >
          L3D
          <span
            style={{
              position: 'absolute',
              bottom: -2,
              right: -2,
              width: 9,
              height: 9,
              borderRadius: '50%',
              backgroundColor:
                fleetSummary && fleetSummary.total > 0 && fleetSummary.online === 0
                  ? 'var(--status-danger)'
                  : fleetSummary && fleetSummary.online < fleetSummary.total
                  ? 'var(--status-warning)'
                  : 'var(--status-success)',
              border: '2px solid var(--bg-card)',
            }}
          />
        </div>
        {isExpanded && (
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: 12.5,
                fontWeight: 700,
                color: 'var(--text-primary)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              LAYERS 3D BOS
            </div>
            <div
              style={{
                fontSize: 11,
                color:
                  fleetSummary && fleetSummary.total > 0 && fleetSummary.online === 0
                    ? 'var(--status-danger)'
                    : fleetSummary && fleetSummary.online < fleetSummary.total
                    ? 'var(--status-warning)'
                    : 'var(--status-success)',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  backgroundColor:
                    fleetSummary && fleetSummary.total > 0 && fleetSummary.online === 0
                      ? 'var(--status-danger)'
                      : fleetSummary && fleetSummary.online < fleetSummary.total
                      ? 'var(--status-warning)'
                      : 'var(--status-success)',
                }}
              />
              {fleetSummary
                ? `${fleetSummary.online}/${fleetSummary.total} Printers Online`
                : 'Syncing Farm...'}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
