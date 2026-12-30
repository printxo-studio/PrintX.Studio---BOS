'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  Plus,
  Bell,
  Command,
  X,
  Menu,
  CheckCheck,
  RefreshCw,
  Trash2,
  Check,
  ExternalLink,
} from 'lucide-react';
import { useTheme } from './ThemeProvider';
import ThemeSkySwitch from '@/components/ui/ThemeSkySwitch';
import LogoutButton from '@/components/ui/LogoutButton';
import {
  getNotificationHref,
  getNotificationVisual,
  NotificationRecord,
} from '@/components/dashboard/AlertsStack';
import {
  apiFetch,
  emitDataUpdated,
  formatRelativeTime,
  SETTINGS_UPDATED_EVENT,
  useLiveRefresh,
} from '@/lib/live';

interface TopbarProps {
  onOpenCommandPalette: () => void;
  onOpenQuickAdd: () => void;
  onToggleMobileMenu?: () => void;
}

export function Topbar({ onOpenCommandPalette, onOpenQuickAdd, onToggleMobileMenu }: TopbarProps) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);

  const [showNotifications, setShowNotifications] = useState(false);
  const [notifTab, setNotifTab] = useState<'unread' | 'all'>('all');
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifError, setNotifError] = useState<string | null>(null);
  const [lastAlertAt, setLastAlertAt] = useState<Date | null>(null);
  const [liveToast, setLiveToast] = useState<NotificationRecord | null>(null);

  const prevUnreadIdsRef = useRef<Set<string> | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [currency, setCurrency] = useState<{ code: string; symbol: string }>({
    code: 'INR',
    symbol: '₹',
  });

  // Load current authenticated user
  useEffect(() => {
    apiFetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data?.user) {
          setCurrentUser(data.user);
        }
      })
      .catch(() => {});
  }, []);

  // Load dynamic currency setting
  const loadCurrency = useCallback(async () => {
    try {
      const res = await apiFetch('/api/settings');
      if (!res.ok) return;
      const data = await res.json();
      const s = data?.settings || data;
      if (s?.defaultCurrency || s?.currencySymbol) {
        setCurrency({
          code: s.defaultCurrency || 'INR',
          symbol: s.currencySymbol || '₹',
        });
      }
    } catch {}
  }, []);

  useEffect(() => {
    loadCurrency();
    const onSettingsChange = (e: any) => {
      const s = e?.detail;
      if (s?.defaultCurrency || s?.currencySymbol) {
        setCurrency({
          code: s.defaultCurrency || 'INR',
          symbol: s.currencySymbol || '₹',
        });
      } else {
        loadCurrency();
      }
    };
    window.addEventListener(SETTINGS_UPDATED_EVENT, onSettingsChange);
    return () => window.removeEventListener(SETTINGS_UPDATED_EVENT, onSettingsChange);
  }, [loadCurrency]);

  // Logout handler
  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    router.push('/login');
    router.refresh();
  };

  // Fetch live notifications (with optional force sync)
  const fetchNotifications = useCallback(async (forceSync: boolean = false) => {
    try {
      setNotifLoading((prev) => (forceSync ? true : prev));
      const res = await apiFetch(`/api/notifications?limit=30${forceSync ? '&force=true' : ''}`);
      if (!res.ok) {
        setNotifError('Could not refresh alerts');
        return;
      }
      const data = await res.json();
      const list: NotificationRecord[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.notifications)
        ? data.notifications
        : [];
      const nextUnread =
        typeof data?.unreadCount === 'number'
          ? data.unreadCount
          : list.filter((n) => !n.isRead).length;

      // Detect newly arrived unread notifications to pop a live toast
      const currentUnreadIds = new Set(list.filter((n) => !n.isRead).map((n) => n.id));
      if (prevUnreadIdsRef.current !== null) {
        const brandNew = list.find((n) => !n.isRead && !prevUnreadIdsRef.current!.has(n.id));
        if (brandNew) {
          setLiveToast(brandNew);
        }
      }
      prevUnreadIdsRef.current = currentUnreadIds;

      setNotifications(list);
      setUnreadCount(nextUnread);
      setNotifError(null);
      setLastAlertAt(new Date());
    } catch {
      setNotifError('Network error checking alerts');
    } finally {
      setNotifLoading(false);
    }
  }, []);

  // Initial fetch + live 10s polling + instant refresh on any mutation event / tab focus
  useEffect(() => {
    fetchNotifications(false);
  }, [fetchNotifications]);

  useLiveRefresh(() => fetchNotifications(false), {
    intervalMs: 10000,
    refreshOnFocus: true,
  });

  // Auto-hide live toast after 5 seconds
  useEffect(() => {
    if (!liveToast) return;
    const t = setTimeout(() => setLiveToast(null), 5000);
    return () => clearTimeout(t);
  }, [liveToast]);

  const handleMarkRead = async (id: string, isRead: boolean = true) => {
    // Optimistic update
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead } : n)));
    setUnreadCount((prev) => Math.max(0, prev + (isRead ? -1 : 1)));
    try {
      const res = await apiFetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, isRead }),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.unreadCount === 'number') setUnreadCount(data.unreadCount);
        emitDataUpdated('notifications');
      } else {
        fetchNotifications(false);
      }
    } catch {
      fetchNotifications(false);
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      const res = await apiFetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllRead: true }),
      });
      if (res.ok) {
        emitDataUpdated('notifications');
      } else {
        fetchNotifications(false);
      }
    } catch {
      fetchNotifications(false);
    }
  };

  const handleDeleteNotification = async (id: string) => {
    const target = notifications.find((n) => n.id === id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (target && !target.isRead) {
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
    try {
      const res = await apiFetch(`/api/notifications?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.unreadCount === 'number') setUnreadCount(data.unreadCount);
        emitDataUpdated('notifications');
      } else {
        fetchNotifications(false);
      }
    } catch {
      fetchNotifications(false);
    }
  };

  const handleClearRead = async () => {
    try {
      const res = await apiFetch('/api/notifications?clearRead=true', { method: 'DELETE' });
      if (res.ok) {
        setNotifications((prev) => prev.filter((n) => !n.isRead));
        emitDataUpdated('notifications');
      }
    } catch {}
  };

  // Debounced search across all entities
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setSearchError(null);
      setIsSearching(false);
      setShowSearchDropdown(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const res = await apiFetch(`/api/search?q=${encodeURIComponent(searchQuery.trim())}`);
        if (res.ok) {
          const data = await res.json();
          setSearchResults(Array.isArray(data) ? data : []);
          setShowSearchDropdown(true);
        } else {
          setSearchResults([]);
          setSearchError('Search unavailable right now.');
          setShowSearchDropdown(true);
        }
      } catch {
        setSearchResults([]);
        setSearchError('Network error while searching.');
        setShowSearchDropdown(true);
      } finally {
        setIsSearching(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Click outside to close search and notifications
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSearchDropdown(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const visibleNotifications =
    notifTab === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;

  const hasReadItems = notifications.some((n) => n.isRead);

  return (
    <>
      <header className="floating-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
          {/* Mobile Sidebar Toggle */}
          {onToggleMobileMenu && (
            <button
              onClick={onToggleMobileMenu}
              className="btn btn-secondary btn-sm mobile-menu-btn"
              style={{ padding: '7px 9px', flexShrink: 0 }}
              title="Open Navigation Menu"
              aria-label="Open Navigation Menu"
            >
              <Menu size={16} />
            </button>
          )}

          {/* Global Search Pill */}
          <div ref={searchRef} className="topbar-search-wrap">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                backgroundColor: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-full)',
                padding: '7px 12px',
                gap: 6,
              }}
            >
              <Search size={14} color="var(--text-tertiary)" style={{ flexShrink: 0 }} />
              <input
                type="text"
                placeholder="Search orders, quotes, SKUs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => {
                  if (searchQuery.trim()) setShowSearchDropdown(true);
                }}
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: 'var(--text-primary)',
                  fontSize: 12.5,
                  minWidth: 0,
                }}
              />
              {isSearching && (
                <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>...</span>
              )}
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchResults([]);
                    setSearchError(null);
                    setShowSearchDropdown(false);
                  }}
                  aria-label="Clear search"
                  style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex' }}
                >
                  <X size={14} />
                </button>
              )}
              <button
                type="button"
                onClick={onOpenCommandPalette}
                className="hide-on-mobile"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 3,
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-default)',
                  borderRadius: 999,
                  padding: '2px 8px',
                  fontSize: 10.5,
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
                title="Open Command Palette (Ctrl+K)"
              >
                <Command size={10} /> K
              </button>
            </div>

            {/* Global Search Dropdown */}
            {showSearchDropdown && searchQuery.trim() && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 10px)',
                  left: 0,
                  right: 0,
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: 'var(--shadow-float)',
                  maxHeight: 400,
                  overflowY: 'auto',
                  zIndex: 100,
                  padding: '6px 0',
                }}
              >
                {searchError ? (
                  <div style={{ padding: '14px 16px', fontSize: 12.5, color: 'var(--status-danger)' }}>
                    {searchError}
                  </div>
                ) : searchResults.length === 0 ? (
                  <div style={{ padding: '16px', fontSize: 12.5, color: 'var(--text-muted)', textAlign: 'center' }}>
                    {isSearching ? 'Searching studio records...' : `No matches found for "${searchQuery.trim()}"`}
                  </div>
                ) : (
                  searchResults.map((item, idx) => (
                    <div
                      key={`${item.type}-${item.url}-${idx}`}
                      onClick={() => {
                        setShowSearchDropdown(false);
                        setSearchQuery('');
                        router.push(item.url);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 16px',
                        cursor: 'pointer',
                        borderBottom: idx < searchResults.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                        fontSize: 12.5,
                        gap: 8,
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.title}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.subtitle}</div>
                      </div>
                      <span className="badge badge-neutral" style={{ fontSize: 10, flexShrink: 0 }}>
                        {item.type}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Controls */}
        <div className="topbar-right-controls">
          {/* Desktop: Animated Sky/Moon Theme Switch */}
          <div className="theme-desktop-only">
            <ThemeSkySwitch theme={theme} onToggle={(next) => setTheme(next)} />
          </div>

          {/* Mobile Only: Circular Sky/Moon Animated Theme Button */}
          <div className="theme-mobile-only">
            <ThemeSkySwitch theme={theme} onToggle={(next) => setTheme(next)} variant="circle" />
          </div>

          {/* Desktop Quick Add Button */}
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="btn btn-primary btn-sm hide-on-mobile"
            style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '7px 11px' }}
            title="Quick Add Record"
          >
            <Plus size={15} /> <span>Quick Add</span>
          </button>

          {/* Live Notifications */}
          <div ref={notifRef} style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => {
                const next = !showNotifications;
                setShowNotifications(next);
                if (next) fetchNotifications(true);
              }}
              className="btn btn-secondary btn-sm"
              style={{ position: 'relative', padding: '7px 9px' }}
              title="Live Notifications & Alerts"
              aria-label={`Notifications (${unreadCount} unread)`}
            >
              <Bell size={15} color={unreadCount > 0 ? 'var(--accent-red)' : 'var(--text-secondary)'} />
              {unreadCount > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: -4,
                    right: -4,
                    minWidth: 17,
                    height: 17,
                    padding: '0 4px',
                    backgroundColor: 'var(--accent-red)',
                    color: '#FFFFFF',
                    borderRadius: 'var(--radius-full)',
                    fontSize: 9.5,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '2px solid var(--bg-card)',
                    boxShadow: '0 0 0 2px var(--accent-red-glow)',
                  }}
                >
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            {/* Live Notifications Popover */}
            {showNotifications && (
              <div className="notif-popover" style={{ width: 'min(390px, calc(100vw - 24px))', padding: 14 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      Alerts &amp; Notifications
                      <span
                        title="Live polling every 10s"
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          backgroundColor: notifError ? 'var(--status-danger)' : 'var(--status-success)',
                          display: 'inline-block',
                        }}
                      />
                    </div>
                    <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                      {unreadCount} unread &bull; {lastAlertAt ? `Synced ${formatRelativeTime(lastAlertAt)}` : 'Syncing...'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <button
                      type="button"
                      onClick={() => fetchNotifications(true)}
                      className="btn btn-ghost btn-sm"
                      style={{ padding: 5 }}
                      title="Refresh alerts now"
                    >
                      <RefreshCw size={13} className={notifLoading ? 'animate-spin' : ''} />
                    </button>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: 10.5, padding: '4px 8px', display: 'flex', alignItems: 'center', gap: 4 }}
                        title="Mark all unread alerts as read"
                      >
                        <CheckCheck size={12} /> Read all
                      </button>
                    )}
                  </div>
                </div>

                {/* Filter Tabs */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 6 }}>
                  <div className="pill-group" style={{ padding: 2 }}>
                    <button
                      type="button"
                      onClick={() => setNotifTab('all')}
                      className={`pill-btn ${notifTab === 'all' ? 'active' : ''}`}
                      style={{ padding: '3px 10px', fontSize: 11 }}
                    >
                      All ({notifications.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setNotifTab('unread')}
                      className={`pill-btn ${notifTab === 'unread' ? 'active' : ''}`}
                      style={{ padding: '3px 10px', fontSize: 11 }}
                    >
                      Unread ({unreadCount})
                    </button>
                  </div>
                  {hasReadItems && (
                    <button
                      type="button"
                      onClick={handleClearRead}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--text-muted)',
                        fontSize: 10.5,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 3,
                      }}
                    >
                      <Trash2 size={11} /> Clear read
                    </button>
                  )}
                </div>

                {notifError && (
                  <div style={{ fontSize: 11.5, color: 'var(--status-danger)', padding: '6px 8px', marginBottom: 8, backgroundColor: 'var(--status-danger-bg)', borderRadius: 8 }}>
                    {notifError}
                  </div>
                )}

                <div style={{ maxHeight: 340, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 7, paddingRight: 2 }}>
                  {visibleNotifications.length === 0 ? (
                    <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12.5 }}>
                      <Bell size={22} style={{ opacity: 0.4, margin: '0 auto 8px auto' }} />
                      <div>{notifTab === 'unread' ? 'All caught up! No unread alerts.' : 'No notifications right now.'}</div>
                    </div>
                  ) : (
                    visibleNotifications.map((n) => {
                      const vis = getNotificationVisual(n.type);
                      const href = getNotificationHref(n);
                      return (
                        <div
                          key={n.id}
                          style={{
                            display: 'flex',
                            gap: 10,
                            padding: '10px 11px',
                            borderRadius: 12,
                            border: n.isRead ? '1px solid var(--border-subtle)' : '1px solid var(--accent-red-border)',
                            backgroundColor: n.isRead ? 'var(--bg-surface)' : 'var(--bg-surface-elevated)',
                            opacity: n.isRead ? 0.78 : 1,
                          }}
                        >
                          <div
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: '50%',
                              backgroundColor: vis.color,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                              marginTop: 2,
                            }}
                          >
                            {vis.icon}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                              <span style={{ fontSize: 9.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: vis.color }}>
                                {(n.type || 'ALERT').replace(/_/g, ' ')}
                              </span>
                              <span style={{ fontSize: 10, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                {formatRelativeTime(n.createdAt)}
                              </span>
                            </div>
                            <Link
                              href={href}
                              onClick={() => {
                                if (!n.isRead) handleMarkRead(n.id, true);
                                setShowNotifications(false);
                              }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                                fontSize: 12.5,
                                fontWeight: 700,
                                color: 'var(--text-primary)',
                                textDecoration: 'none',
                                marginTop: 2,
                              }}
                            >
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.title}</span>
                              <ExternalLink size={11} style={{ flexShrink: 0, opacity: 0.6 }} />
                            </Link>
                            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2, lineHeight: 1.35 }}>
                              {n.message}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6 }}>
                              <button
                                type="button"
                                onClick={() => handleMarkRead(n.id, !n.isRead)}
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  padding: 0,
                                  fontSize: 10.5,
                                  fontWeight: 600,
                                  color: 'var(--text-muted)',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 3,
                                }}
                              >
                                <Check size={11} /> {n.isRead ? 'Mark unread' : 'Mark read'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteNotification(n.id)}
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  padding: 0,
                                  fontSize: 10.5,
                                  color: 'var(--text-muted)',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 3,
                                }}
                              >
                                <Trash2 size={10} /> Dismiss
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Currency Pill */}
          <div
            className="hide-on-mobile"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              padding: '6px 12px',
              borderRadius: 'var(--radius-full)',
              backgroundColor: 'var(--bg-pill)',
              border: '1px solid var(--border-subtle)',
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--text-secondary)',
            }}
          >
            <span>{currency.symbol}</span> {currency.code}
          </div>

          {/* Studio Operator Profile & Logout */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '4px 10px 4px 5px',
                borderRadius: 'var(--radius-full)',
                backgroundColor: 'var(--bg-pill)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: '50%',
                  backgroundColor: 'var(--accent-red)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#FFFFFF',
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <span className="hide-on-mobile" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                {currentUser?.role || 'User'}
              </span>
            </div>

            <LogoutButton onClick={handleLogout} />
          </div>
        </div>
      </header>

      {/* Live Incoming Alert Toast */}
      {liveToast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            top: 76,
            right: 20,
            zIndex: 1200,
            width: 'min(340px, calc(100vw - 32px))',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--accent-red-border)',
            borderLeft: '4px solid var(--accent-red)',
            borderRadius: 14,
            boxShadow: 'var(--shadow-float)',
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
          }}
        >
          <Bell size={16} color="var(--accent-red)" style={{ marginTop: 2, flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--accent-red)', textTransform: 'uppercase' }}>
              New Live Alert
            </div>
            <Link
              href={getNotificationHref(liveToast)}
              onClick={() => {
                handleMarkRead(liveToast.id, true);
                setLiveToast(null);
              }}
              style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)', textDecoration: 'none', display: 'block', marginTop: 1 }}
            >
              {liveToast.title}
            </Link>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
              {liveToast.message}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLiveToast(null)}
            style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 2 }}
            aria-label="Dismiss toast"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </>
  );
}
