'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  Plus,
  Bell,
  Command,
  X,
  Menu,
  Sparkles,
} from 'lucide-react';
import { useTheme } from './ThemeProvider';
import SourceStack from '@/components/ui/SourceStack';
import ThemeSkySwitch from '@/components/ui/ThemeSkySwitch';
import LogoutButton from '@/components/ui/LogoutButton';
import { mapNotificationsToCitations } from '@/components/dashboard/AlertsStack';

interface TopbarProps {
  onOpenCommandPalette: () => void;
  onOpenQuickAdd: () => void;
  onOpenAiInsights?: () => void;
  onToggleMobileMenu?: () => void;
}

export function Topbar({ onOpenCommandPalette, onOpenQuickAdd, onOpenAiInsights, onToggleMobileMenu }: TopbarProps) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);

  // Load current authenticated user
  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data?.user) {
          setCurrentUser(data.user);
        }
      })
      .catch(() => {});
  }, []);

  // Logout handler
  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (_) {}
    router.push('/login');
    router.refresh();
  };

  // Load notifications
  useEffect(() => {
    fetch('/api/notifications')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setNotifications(data))
      .catch(() => {});
  }, []);

  // Debounced search across all entities
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}`);
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data);
          setShowSearchDropdown(true);
        }
      } catch (err) {
        console.error(err);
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

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <header className="floating-topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
        {/* Mobile Sidebar Toggle */}
        {onToggleMobileMenu && (
          <button
            onClick={onToggleMobileMenu}
            className="btn btn-secondary btn-sm mobile-menu-btn"
            style={{ padding: '7px 10px' }}
            title="Open Navigation Menu"
            aria-label="Open Navigation Menu"
          >
            <Menu size={16} />
          </button>
        )}

        {/* Global Search Pill */}
        <div ref={searchRef} style={{ position: 'relative', width: '400px', maxWidth: '100%' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              backgroundColor: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-full)',
              padding: '7px 14px',
              gap: 8,
            }}
          >
            <Search size={15} color="var(--text-tertiary)" />
            <input
              type="text"
              placeholder="Search orders, quotes, customers, SKUs, spools..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => {
                if (searchResults.length > 0) setShowSearchDropdown(true);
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
                onClick={() => setSearchQuery('')}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex' }}
              >
                <X size={14} />
              </button>
            )}
            <button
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
          {showSearchDropdown && searchResults.length > 0 && (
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
              {searchResults.map((item, idx) => (
                <div
                  key={idx}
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
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{item.title}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.subtitle}</div>
                  </div>
                  <span className="badge badge-neutral" style={{ fontSize: 10 }}>
                    {item.type}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right Controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
        {/* Animated Sky/Moon Theme Switch */}
        <ThemeSkySwitch theme={theme} onToggle={(next) => setTheme(next)} />

        {/* LAYERS AI Insights Trigger */}
        {onOpenAiInsights && (
          <button
            type="button"
            onClick={onOpenAiInsights}
            className="btn btn-secondary btn-sm"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              borderColor: 'var(--accent-red-border)',
              color: 'var(--accent-red)',
            }}
            title="LAYERS AI Shop-Floor Recommendations (Free Tier)"
          >
            <Sparkles size={14} /> <span className="hide-on-mobile">AI Insights</span>
          </button>
        )}

        {/* Quick Add Button */}
        <button
          onClick={onOpenQuickAdd}
          className="btn btn-primary btn-sm"
          style={{ display: 'flex', alignItems: 'center', gap: 5 }}
          title="Quick Add Record"
        >
          <Plus size={15} /> <span className="hide-on-mobile">Quick Add</span>
        </button>

        {/* Notifications */}
        <div ref={notifRef} style={{ position: 'relative' }}>
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="btn btn-secondary btn-sm"
            style={{ position: 'relative', padding: '7px 10px' }}
            title="Notifications & Alerts"
          >
            <Bell size={15} color={unreadCount > 0 ? 'var(--accent-red)' : 'var(--text-secondary)'} />
            {unreadCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: -3,
                  right: -3,
                  minWidth: 16,
                  height: 16,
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
                }}
              >
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown powered by SourceStack */}
          {showNotifications && (
            <div
              style={{
                position: 'absolute',
                top: 'calc(100% + 10px)',
                right: 0,
                width: 372,
                maxWidth: '92vw',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-float)',
                zIndex: 100,
                padding: 12,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '2px 4px 10px 4px',
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                  System Alerts &amp; Notifications
                </span>
                <span className="badge badge-neutral" style={{ fontSize: 10 }}>
                  {notifications.length} active
                </span>
              </div>

              <SourceStack
                sources={mapNotificationsToCitations(notifications)}
                label="Alerts"
                defaultOpen={true}
                showExcerpt={true}
                newTab={false}
                width="100%"
                radius={16}
              />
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
          <span>₹</span> INR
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
              {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'O'}
            </div>
            <span className="hide-on-mobile" style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
              {currentUser?.role || 'Owner'}
            </span>
          </div>

          <LogoutButton onClick={handleLogout} />
        </div>
      </div>
    </header>
  );
}
