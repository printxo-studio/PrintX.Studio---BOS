'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Search, LayoutDashboard, PlusCircle, X } from 'lucide-react';
import { NAVIGATION_MODULES } from '@/lib/constants';
import { SIDEBAR_GROUP_TO_ACCESS } from '@/lib/permissions';
import { apiFetch } from '@/lib/live';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenQuickAdd: (type?: string) => void;
}

export function CommandPalette({ isOpen, onClose, onOpenQuickAdd }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [userAccess, setUserAccess] = useState<{ role?: string; allowedModules?: string[] }>({});

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveIdx(0);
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
  }, [isOpen]);

  const quickActions = useMemo(
    () => [
      { id: 'act-lead', title: 'Create New Lead', group: 'Quick Action', run: () => { onClose(); onOpenQuickAdd('lead'); } },
      { id: 'act-customer', title: 'Create New Customer', group: 'Quick Action', run: () => { onClose(); onOpenQuickAdd('customer'); } },
      { id: 'act-expense', title: 'Record Business Expense', group: 'Quick Action', run: () => { onClose(); onOpenQuickAdd('expense'); } },
      { id: 'act-quote', title: 'Create New Quote', group: 'Quick Action', run: () => { onClose(); router.push('/quotes/new'); } },
      { id: 'act-order', title: 'Create New Order', group: 'Quick Action', run: () => { onClose(); router.push('/orders/new'); } },
      { id: 'act-job', title: 'Create Print Job', group: 'Quick Action', run: () => { onClose(); router.push('/production/new-job'); } },
      { id: 'act-spool', title: 'Add Filament Spool', group: 'Quick Action', run: () => { onClose(); router.push('/filament'); } },
      { id: 'act-qc', title: 'Record QC Inspection', group: 'Quick Action', run: () => { onClose(); router.push('/quality'); } },
    ],
    [onClose, onOpenQuickAdd, router]
  );

  const visibleModules = useMemo(() => {
    return NAVIGATION_MODULES.filter((mod) => {
      if (!userAccess.role || userAccess.role === 'OWNER') return true;
      if (mod.id === 'access' && userAccess.role !== 'ADMIN') return false;
      const allowed = userAccess.allowedModules;
      if (!allowed || allowed.includes('ALL')) return true;
      const groupId = SIDEBAR_GROUP_TO_ACCESS[mod.group] || 'overview';
      return allowed.includes(groupId);
    });
  }, [userAccess]);

  const q = query.trim().toLowerCase();
  const filteredActions = quickActions.filter((a) => !q || a.title.toLowerCase().includes(q));
  const filteredModules = visibleModules.filter(
    (m) => !q || m.name.toLowerCase().includes(q) || m.group.toLowerCase().includes(q)
  );

  const combined = useMemo(
    () => [
      ...filteredActions.map((a) => ({ kind: 'action' as const, key: a.id, title: a.title, group: a.group, run: a.run })),
      ...filteredModules.map((m) => ({
        kind: 'nav' as const,
        key: m.id,
        title: m.name,
        group: m.group,
        run: () => {
          onClose();
          router.push(m.path);
        },
      })),
    ],
    [filteredActions, filteredModules, onClose, router]
  );

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((prev) => (combined.length > 0 ? (prev + 1) % combined.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((prev) => (combined.length > 0 ? (prev - 1 + combined.length) % combined.length : 0));
      } else if (e.key === 'Enter' && combined[activeIdx]) {
        e.preventDefault();
        combined[activeIdx].run();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, combined, activeIdx]);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        style={{ maxWidth: 580, marginTop: '-10vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '14px 18px',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <Search size={18} color="var(--accent-red)" />
          <input
            type="text"
            autoFocus
            placeholder="Type a command or jump to page... (Esc to close)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-primary)',
              fontSize: 14,
            }}
          />
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} style={{ padding: 4 }}>
            <X size={16} />
          </button>
        </div>

        <div style={{ maxHeight: 380, overflowY: 'auto', padding: '12px 10px' }}>
          {combined.length === 0 ? (
            <div style={{ padding: '28px 16px', textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
              No commands or pages match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <>
              {filteredActions.length > 0 && (
                <div style={{ marginBottom: 14 }}>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      color: 'var(--text-muted)',
                      padding: '4px 10px',
                    }}
                  >
                    Quick Actions
                  </div>
                  {filteredActions.map((action, i) => {
                    const selected = activeIdx === i;
                    return (
                      <div
                        key={action.id}
                        onClick={action.run}
                        onMouseEnter={() => setActiveIdx(i)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          padding: '8px 12px',
                          borderRadius: 'var(--radius-sm)',
                          cursor: 'pointer',
                          fontSize: 13,
                          color: 'var(--text-primary)',
                          backgroundColor: selected ? 'var(--bg-surface-hover)' : 'transparent',
                        }}
                      >
                        <PlusCircle size={15} color="var(--accent-red)" />
                        <span>{action.title}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {filteredModules.length > 0 && (
                <div>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      color: 'var(--text-muted)',
                      padding: '4px 10px',
                    }}
                  >
                    Navigation
                  </div>
                  {filteredModules.map((mod, idx) => {
                    const globalIdx = filteredActions.length + idx;
                    const selected = activeIdx === globalIdx;
                    return (
                      <div
                        key={mod.id}
                        onClick={() => {
                          router.push(mod.path);
                          onClose();
                        }}
                        onMouseEnter={() => setActiveIdx(globalIdx)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 12px',
                          borderRadius: 'var(--radius-sm)',
                          cursor: 'pointer',
                          fontSize: 13,
                          color: 'var(--text-primary)',
                          backgroundColor: selected ? 'var(--bg-surface-hover)' : 'transparent',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <LayoutDashboard size={15} color="var(--text-muted)" />
                          <span>{mod.name}</span>
                        </div>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{mod.group}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        <div
          style={{
            padding: '8px 16px',
            borderTop: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            fontSize: 11.5,
            color: 'var(--text-muted)',
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          <span><strong>↑↓</strong> Navigate &bull; <strong>Enter</strong> Open &bull; <strong>Ctrl+K</strong> Toggle</span>
          <span>LAYERS 3D BOS</span>
        </div>
      </div>
    </div>
  );
}
