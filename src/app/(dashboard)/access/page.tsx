'use client';

import { useLiveRefresh } from '@/lib/live';
import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Users,
  Database,
  CheckCircle2,
  XCircle,
  Edit2,
  Trash2,
  KeyRound,
  Mail,
  Lock,
  Unlock,
  Copy,
  Check,
  RefreshCw,
  Clock,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/StatusBadge';
import GlideSelect from '@/components/ui/GlideSelect';
import HoldButton from '@/components/ui/HoldButton';
import { ACCESS_MODULE_GROUPS, ROLE_DEFAULT_MODULES } from '@/lib/permissions';

const ROLES = [
  'ADMIN',
  'MANAGER',
  'PRODUCTION',
  'DESIGNER',
  'QUALITY',
  'SALES',
  'FINANCE',
  'VIEWER',
];

export default function TeamAccessPage() {
  const [colleagues, setColleagues] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [separateDbActive, setSeparateDbActive] = useState(false);
  const [googleOAuthConfigured, setGoogleOAuthConfigured] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);
  const [origin, setOrigin] = useState('http://localhost:3001');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rosterView, setRosterView] = useState<'cards' | 'table'>('cards');

  const [form, setForm] = useState({
    name: '',
    email: '',
    department: '',
    role: 'PRODUCTION',
    active: true,
    allowGoogleLogin: true,
    allowPasswordLogin: false,
    password: '',
    allowedModules: ['overview', 'manufacturing'] as string[],
    canEdit: true,
    canDelete: false,
    canViewFinancials: false,
    notes: '',
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }
    loadAccessData();
  }, []);

  // Keep all KPI cards, tables, and operational statuses live
  useLiveRefresh(() => {
    void loadAccessData();
  }, { intervalMs: 15000, refreshOnFocus: true });

  const loadAccessData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/access/colleagues', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.success) {
        setColleagues(data.colleagues || []);
        setAuditLogs(data.auditLogs || []);
        setSeparateDbActive(Boolean(data.separateDbActive));
        setGoogleOAuthConfigured(Boolean(data.googleOAuthConfigured));
      }
    } catch (err) {
      console.error('Failed to load colleagues:', err);
    } finally {
      setLoading(false);
    }
  };

  const openAddModal = () => {
    setEditingId(null);
    setErrorMsg(null);
    setForm({
      name: '',
      email: '',
      department: '',
      role: 'PRODUCTION',
      active: true,
      allowGoogleLogin: true,
      allowPasswordLogin: false,
      password: '',
      allowedModules: ROLE_DEFAULT_MODULES.PRODUCTION,
      canEdit: true,
      canDelete: false,
      canViewFinancials: false,
      notes: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (col: any) => {
    setEditingId(col.id);
    setErrorMsg(null);
    setForm({
      name: col.name || '',
      email: col.email || '',
      department: col.department || '',
      role: col.role || 'PRODUCTION',
      active: Boolean(col.active),
      allowGoogleLogin: Boolean(col.allowGoogleLogin),
      allowPasswordLogin: Boolean(col.allowPasswordLogin),
      password: '',
      allowedModules: col.allowedModulesList || ['overview'],
      canEdit: Boolean(col.canEdit),
      canDelete: Boolean(col.canDelete),
      canViewFinancials: Boolean(col.canViewFinancials),
      notes: col.notes || '',
    });
    setIsModalOpen(true);
  };

  const handleRoleChange = (nextRole: string) => {
    const defaults = ROLE_DEFAULT_MODULES[nextRole] || ['overview'];
    setForm((prev) => ({
      ...prev,
      role: nextRole,
      allowedModules: defaults,
      canEdit: nextRole !== 'VIEWER',
      canDelete: nextRole === 'ADMIN',
      canViewFinancials: ['ADMIN', 'MANAGER', 'FINANCE', 'SALES'].includes(nextRole),
    }));
  };

  const toggleModule = (modId: string) => {
    setForm((prev) => {
      if (modId === 'ALL') {
        return {
          ...prev,
          allowedModules: prev.allowedModules.includes('ALL') ? ['overview'] : ['ALL'],
        };
      }
      const clean = prev.allowedModules.filter((m) => m !== 'ALL');
      const exists = clean.includes(modId);
      const next = exists ? clean.filter((m) => m !== modId) : [...clean, modId];
      return { ...prev, allowedModules: next.length > 0 ? next : ['overview'] };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    try {
      const url = editingId ? `/api/access/colleagues/${editingId}` : '/api/access/colleagues';
      const method = editingId ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to save colleague access');
        setSaving(false);
        return;
      }

      setIsModalOpen(false);
      await loadAccessData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Network error');
    } finally {
      setSaving(false);
    }
  };

  const handleInlinePatchColleague = async (col: any, patch: Record<string, any>) => {
    try {
      const res = await fetch(`/api/access/colleagues/${col.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        loadAccessData();
      } else {
        const d = await res.json();
        alert(d.error || 'Failed to update access');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleInlineToggleModule = async (col: any, modId: string) => {
    const currentMods: string[] = col.allowedModulesList || ['overview'];
    let nextMods: string[];
    if (modId === 'ALL') {
      nextMods = currentMods.includes('ALL') ? ['overview'] : ['ALL'];
    } else {
      const clean = currentMods.filter((m) => m !== 'ALL');
      nextMods = clean.includes(modId) ? clean.filter((m) => m !== modId) : [...clean, modId];
      if (nextMods.length === 0) nextMods = ['overview'];
    }
    await handleInlinePatchColleague(col, { allowedModules: nextMods });
  };

  const handleQuickToggleActive = async (col: any) => {
    await handleInlinePatchColleague(col, { active: !col.active });
  };

  const performDelete = async (col: any) => {
    try {
      const res = await fetch(`/api/access/colleagues/${col.id}`, { method: 'DELETE' });
      if (res.ok) loadAccessData();
      else {
        const d = await res.json();
        alert(d.error || 'Unable to delete');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (col: any) => {
    if (!confirm(`Remove access for ${col.name} (${col.email})?`)) return;
    await performDelete(col);
  };

  const callbackUri = `${origin}/api/auth/google/callback`;

  const copyCallback = () => {
    navigator.clipboard.writeText(callbackUri);
    setCopiedUri(true);
    setTimeout(() => setCopiedUri(false), 2000);
  };

  const activeCount = colleagues.filter((c) => c.active).length;
  const googleEnabledCount = colleagues.filter((c) => c.active && c.allowGoogleLogin).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Header */}
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">
            <ShieldCheck size={23} color="var(--accent-red)" /> Team &amp; Colleague Access Control
          </h1>
          <p className="page-subtitle">
            Dedicated Access Registry &bull; Google Sign-In Allowlist &bull; Module Permissions &amp; Audit Trail
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button onClick={loadAccessData} className="btn btn-secondary btn-sm">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button onClick={openAddModal} className="btn btn-primary btn-sm">
            <UserPlus size={15} /> Grant Colleague Access
          </button>
        </div>
      </div>

      {/* Top Architecture & Google OAuth Setup Cards */}
      <div className="dashboard-grid-2">
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--accent-red-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Database size={18} color="var(--accent-red)" />
              </div>
              <div>
                <h3 style={{ fontSize: 15.5, fontWeight: 700, margin: 0 }}>Access Control Database</h3>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {separateDbActive
                    ? 'Connected to dedicated ACCESS_DATABASE_URL instance'
                    : 'Isolated ColleagueAccess & AccessAuditLog tables active'}
                </div>
              </div>
            </div>
            <span className="badge badge-success">Online</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--bg-surface-elevated)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Total Roster</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)' }}>{colleagues.length}</div>
            </div>
            <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--bg-surface-elevated)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Active Users</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--status-success)' }}>{activeCount}</div>
            </div>
            <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--bg-surface-elevated)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Google SSO</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--status-info)' }}>{googleEnabledCount}</div>
            </div>
          </div>
        </div>

        {/* Google OAuth Status & Callback URI */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div>
              <h3 style={{ fontSize: 15.5, fontWeight: 700, margin: 0 }}>Google Sign-In Integration</h3>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Only colleagues listed below with Google Login enabled can sign in
              </div>
            </div>
            <span className={`badge ${googleOAuthConfigured ? 'badge-success' : 'badge-warning'}`}>
              {googleOAuthConfigured ? 'Configured' : 'Env Keys Needed'}
            </span>
          </div>

          <div
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-subtle)',
              fontSize: 12,
            }}
          >
            <div style={{ color: 'var(--text-muted)', marginBottom: 4, fontWeight: 600 }}>
              Google Cloud Authorized Redirect URI:
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <code style={{ color: 'var(--text-primary)', wordBreak: 'break-all' }}>{callbackUri}</code>
              <button type="button" onClick={copyCallback} className="btn btn-secondary btn-sm" style={{ flexShrink: 0 }}>
                {copiedUri ? <Check size={13} /> : <Copy size={13} />}
                {copiedUri ? 'Copied' : 'Copy'}
              </button>
            </div>
            {!googleOAuthConfigured && (
              <div style={{ fontSize: 11, color: 'var(--status-warning)', marginTop: 6 }}>
                Add <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> to <code>.env</code> to activate Google Sign-In.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Colleague Accessibility Matrix — Card Grid View (Default) & Table View */}
      <div className="card" style={{ padding: rosterView === 'cards' ? '20px 22px' : 0, overflow: rosterView === 'table' ? 'hidden' : 'visible' }}>
        <div
          className={rosterView === 'table' ? 'table-toolbar' : 'card-header'}
          style={{ flexWrap: 'wrap' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Users size={16} color="var(--accent-red)" />
            <span style={{ fontWeight: 700, fontSize: 15 }}>Colleague Accessibility Matrix</span>
            <span className="badge badge-neutral" style={{ fontSize: 10.5 }}>{colleagues.length} users</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Click any role, module, or capability badge below to grant or revoke immediately
            </span>
            <div className="pill-group" style={{ padding: 2 }}>
              <button
                type="button"
                onClick={() => setRosterView('cards')}
                className={`pill-btn ${rosterView === 'cards' ? 'active' : ''}`}
                style={{ fontSize: 11, padding: '4px 10px' }}
              >
                Control Cards
              </button>
              <button
                type="button"
                onClick={() => setRosterView('table')}
                className={`pill-btn ${rosterView === 'table' ? 'active' : ''}`}
                style={{ fontSize: 11, padding: '4px 10px' }}
              >
                Matrix Table
              </button>
            </div>
          </div>
        </div>

        {rosterView === 'cards' ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(360px, 100%), 1fr))',
              gap: 16,
            }}
          >
            {colleagues.map((col) => {
              const isOwner = col.role === 'OWNER';
              const mods: string[] = col.allowedModulesList || [];

              return (
                <div
                  key={col.id}
                  style={{
                    padding: '16px 18px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-surface-elevated)',
                    border: col.active
                      ? '1px solid var(--border-subtle)'
                      : '1px solid var(--status-danger-border)',
                    borderTop: `3px solid ${isOwner ? 'var(--accent-red)' : col.active ? 'var(--status-success)' : 'var(--status-danger)'}`,
                    boxShadow: 'var(--shadow-sm)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 14,
                  }}
                >
                  {/* Card Top: Identity & Active/Revoked Switch */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      {col.avatarUrl ? (
                        <img
                          src={col.avatarUrl}
                          alt={col.name}
                          style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                        />
                      ) : (
                        <div
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: '50%',
                            backgroundColor: isOwner ? 'var(--accent-red)' : 'var(--bg-card)',
                            color: isOwner ? '#FFFFFF' : 'var(--text-primary)',
                            border: '1px solid var(--border-default)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 800,
                            fontSize: 14,
                            flexShrink: 0,
                          }}
                        >
                          {col.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: 14.5, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {col.name}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {col.email}
                        </div>
                        <div style={{ fontSize: 10.5, color: 'var(--text-tertiary)', marginTop: 1 }}>
                          {col.department || 'General'} &bull;{' '}
                          {col.lastLoginAt
                            ? `Last login ${new Date(col.lastLoginAt).toLocaleDateString()} (${col.lastAuthProvider || 'LOGIN'})`
                            : 'Never logged in'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isOwner}
                      onClick={() => handleQuickToggleActive(col)}
                      className={`badge ${col.active ? 'badge-success' : 'badge-danger'}`}
                      style={{ cursor: isOwner ? 'default' : 'pointer', flexShrink: 0 }}
                      title={isOwner ? 'Primary Owner' : 'Click to grant or revoke account access'}
                    >
                      {col.active ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                      {col.active ? 'Active' : 'Revoked'}
                    </button>
                  </div>

                  {/* Role & Auth Methods Row */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                        Role:
                      </span>
                      {isOwner ? (
                        <StatusBadge status={col.role} variant="accent" />
                      ) : (
                        <GlideSelect
                          size="sm"
                          menuWidth={165}
                          value={col.role}
                          onChange={(nextRole) => {
                            const defaults = ROLE_DEFAULT_MODULES[nextRole] || ['overview'];
                            handleInlinePatchColleague(col, {
                              role: nextRole,
                              allowedModules: defaults,
                              canEdit: nextRole !== 'VIEWER',
                              canDelete: nextRole === 'ADMIN',
                              canViewFinancials: ['ADMIN', 'MANAGER', 'FINANCE', 'SALES'].includes(nextRole),
                            });
                          }}
                          options={ROLES.map((r) => ({ value: r, label: r }))}
                          ariaLabel={`Role for ${col.name}`}
                        />
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        disabled={isOwner}
                        onClick={() => handleInlinePatchColleague(col, { allowGoogleLogin: !col.allowGoogleLogin })}
                        className={`badge ${col.allowGoogleLogin ? 'badge-info' : 'badge-neutral'}`}
                        style={{ fontSize: 10, cursor: isOwner ? 'default' : 'pointer', opacity: col.allowGoogleLogin ? 1 : 0.48 }}
                        title={isOwner ? 'Owner auth' : 'Click to toggle Google Sign-In'}
                      >
                        Google SSO
                      </button>
                      <button
                        type="button"
                        disabled={isOwner}
                        onClick={() => handleInlinePatchColleague(col, { allowPasswordLogin: !col.allowPasswordLogin })}
                        className={`badge ${col.allowPasswordLogin ? 'badge-success' : 'badge-neutral'}`}
                        style={{ fontSize: 10, cursor: isOwner ? 'default' : 'pointer', opacity: col.allowPasswordLogin ? 1 : 0.48 }}
                        title={isOwner ? 'Owner auth' : 'Click to toggle Password Sign-In'}
                      >
                        Password
                      </button>
                    </div>
                  </div>

                  {/* Allowed BOS Modules */}
                  <div>
                    <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', marginBottom: 6 }}>
                      Accessible BOS Modules
                    </div>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      {isOwner ? (
                        <span className="badge badge-accent" style={{ fontSize: 10.5 }}>All Studio Modules</span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleInlineToggleModule(col, 'ALL')}
                            className={`badge ${mods.includes('ALL') ? 'badge-accent' : 'badge-neutral'}`}
                            style={{ fontSize: 10, cursor: 'pointer' }}
                            title="Grant or revoke full studio access"
                          >
                            ALL MODULES
                          </button>
                          {ACCESS_MODULE_GROUPS.map((grp) => {
                            const enabled = mods.includes('ALL') || mods.includes(grp.id);
                            return (
                              <button
                                key={grp.id}
                                type="button"
                                onClick={() => handleInlineToggleModule(col, grp.id)}
                                className={`badge ${enabled ? 'badge-info' : 'badge-neutral'}`}
                                style={{
                                  fontSize: 10,
                                  cursor: 'pointer',
                                  opacity: enabled ? 1 : 0.45,
                                }}
                                title={`${enabled ? 'Revoke' : 'Grant'} ${grp.label} (${grp.desc})`}
                              >
                                {grp.label}
                              </button>
                            );
                          })}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Capabilities & Actions Footer */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 8,
                      paddingTop: 10,
                      borderTop: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        disabled={isOwner}
                        onClick={() => handleInlinePatchColleague(col, { canEdit: !col.canEdit })}
                        className={`badge ${col.canEdit ? 'badge-success' : 'badge-warning'}`}
                        style={{ fontSize: 10, cursor: isOwner ? 'default' : 'pointer' }}
                        title="Toggle Edit vs Read-Only"
                      >
                        {col.canEdit ? 'Can Edit' : 'Read-Only'}
                      </button>
                      <button
                        type="button"
                        disabled={isOwner}
                        onClick={() => handleInlinePatchColleague(col, { canDelete: !col.canDelete })}
                        className={`badge ${col.canDelete ? 'badge-danger' : 'badge-neutral'}`}
                        style={{ fontSize: 10, cursor: isOwner ? 'default' : 'pointer', opacity: col.canDelete ? 1 : 0.48 }}
                        title="Toggle Delete permission"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        disabled={isOwner}
                        onClick={() => handleInlinePatchColleague(col, { canViewFinancials: !col.canViewFinancials })}
                        className={`badge ${col.canViewFinancials ? 'badge-purple' : 'badge-neutral'}`}
                        style={{ fontSize: 10, cursor: isOwner ? 'default' : 'pointer', opacity: col.canViewFinancials ? 1 : 0.48 }}
                        title="Toggle Finance visibility"
                      >
                        Financials
                      </button>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        onClick={() => openEditModal(col)}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '4px 9px', fontSize: 11 }}
                        title="Edit Name / Email / Password / Notes"
                      >
                        <Edit2 size={12} /> Details
                      </button>
                      {!isOwner && (
                        <HoldButton
                          size="xs"
                          holdTime={1100}
                          doneLabel="Removed"
                          title="Hold to remove colleague access"
                          icon={<Trash2 size={12} />}
                          onHold={() => performDelete(col)}
                        >
                          Remove
                        </HoldButton>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
        <div style={{ width: '100%', overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Colleague</th>
                <th>Role</th>
                <th>Auth Methods</th>
                <th>Allowed Modules</th>
                <th>Capabilities</th>
                <th>Last Login</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {colleagues.map((col) => {
                const isOwner = col.role === 'OWNER';
                const mods: string[] = col.allowedModulesList || [];
                return (
                  <tr key={col.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {col.avatarUrl ? (
                          <img
                            src={col.avatarUrl}
                            alt={col.name}
                            style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover' }}
                          />
                        ) : (
                          <div
                            style={{
                              width: 32,
                              height: 32,
                              borderRadius: '50%',
                              backgroundColor: isOwner ? 'var(--accent-red)' : 'var(--bg-surface-elevated)',
                              color: isOwner ? '#FFFFFF' : 'var(--text-primary)',
                              border: '1px solid var(--border-subtle)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 700,
                              fontSize: 12,
                              flexShrink: 0,
                            }}
                          >
                            {col.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{col.name}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {col.email} {col.department ? `• ${col.department}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      {isOwner ? (
                        <StatusBadge status={col.role} variant="accent" />
                      ) : (
                        <GlideSelect
                          size="sm"
                          menuWidth={165}
                          value={col.role}
                          onChange={(nextRole) => {
                            const defaults = ROLE_DEFAULT_MODULES[nextRole] || ['overview'];
                            handleInlinePatchColleague(col, {
                              role: nextRole,
                              allowedModules: defaults,
                              canEdit: nextRole !== 'VIEWER',
                              canDelete: nextRole === 'ADMIN',
                              canViewFinancials: ['ADMIN', 'MANAGER', 'FINANCE', 'SALES'].includes(nextRole),
                            });
                          }}
                          options={ROLES.map((r) => ({ value: r, label: r }))}
                          ariaLabel={`Role for ${col.name}`}
                        />
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          disabled={isOwner}
                          onClick={() => handleInlinePatchColleague(col, { allowGoogleLogin: !col.allowGoogleLogin })}
                          className={`badge ${col.allowGoogleLogin ? 'badge-info' : 'badge-neutral'}`}
                          style={{ fontSize: 10, cursor: isOwner ? 'default' : 'pointer', opacity: col.allowGoogleLogin ? 1 : 0.55 }}
                          title={isOwner ? 'Owner auth' : 'Click to toggle Google Sign-In'}
                        >
                          Google
                        </button>
                        <button
                          type="button"
                          disabled={isOwner}
                          onClick={() => handleInlinePatchColleague(col, { allowPasswordLogin: !col.allowPasswordLogin })}
                          className={`badge ${col.allowPasswordLogin ? 'badge-success' : 'badge-neutral'}`}
                          style={{ fontSize: 10, cursor: isOwner ? 'default' : 'pointer', opacity: col.allowPasswordLogin ? 1 : 0.55 }}
                          title={isOwner ? 'Owner auth' : 'Click to toggle Password Sign-In'}
                        >
                          Password
                        </button>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', maxWidth: 300 }}>
                        {isOwner ? (
                          <span className="badge badge-accent" style={{ fontSize: 10 }}>All Modules</span>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleInlineToggleModule(col, 'ALL')}
                              className={`badge ${mods.includes('ALL') ? 'badge-accent' : 'badge-neutral'}`}
                              style={{ fontSize: 10, cursor: 'pointer' }}
                              title="Click to toggle full studio access"
                            >
                              ALL
                            </button>
                            {ACCESS_MODULE_GROUPS.map((grp) => {
                              const enabled = mods.includes('ALL') || mods.includes(grp.id);
                              return (
                                <button
                                  key={grp.id}
                                  type="button"
                                  onClick={() => handleInlineToggleModule(col, grp.id)}
                                  className={`badge ${enabled ? 'badge-info' : 'badge-neutral'}`}
                                  style={{
                                    fontSize: 9.5,
                                    cursor: 'pointer',
                                    opacity: enabled ? 1 : 0.45,
                                    padding: '2px 6px',
                                  }}
                                  title={`${enabled ? 'Revoke' : 'Grant'} ${grp.label}`}
                                >
                                  {grp.label.split(' ')[0]}
                                </button>
                              );
                            })}
                          </>
                        )}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          disabled={isOwner}
                          onClick={() => handleInlinePatchColleague(col, { canEdit: !col.canEdit })}
                          className={`badge ${col.canEdit ? 'badge-success' : 'badge-warning'}`}
                          style={{ fontSize: 10, cursor: isOwner ? 'default' : 'pointer' }}
                          title="Click to toggle Edit vs Read-Only"
                        >
                          {col.canEdit ? 'Edit' : 'Read-Only'}
                        </button>
                        <button
                          type="button"
                          disabled={isOwner}
                          onClick={() => handleInlinePatchColleague(col, { canDelete: !col.canDelete })}
                          className={`badge ${col.canDelete ? 'badge-danger' : 'badge-neutral'}`}
                          style={{ fontSize: 10, cursor: isOwner ? 'default' : 'pointer', opacity: col.canDelete ? 1 : 0.5 }}
                          title="Click to toggle Delete permission"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          disabled={isOwner}
                          onClick={() => handleInlinePatchColleague(col, { canViewFinancials: !col.canViewFinancials })}
                          className={`badge ${col.canViewFinancials ? 'badge-purple' : 'badge-neutral'}`}
                          style={{ fontSize: 10, cursor: isOwner ? 'default' : 'pointer', opacity: col.canViewFinancials ? 1 : 0.5 }}
                          title="Click to toggle Financial visibility"
                        >
                          Finance
                        </button>
                      </div>
                    </td>
                    <td style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {col.lastLoginAt ? (
                        <div>
                          <div>{new Date(col.lastLoginAt).toLocaleDateString()}</div>
                          <div style={{ fontSize: 10.5 }}>{col.lastAuthProvider || 'LOGIN'}</div>
                        </div>
                      ) : (
                        'Never'
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        disabled={isOwner}
                        onClick={() => handleQuickToggleActive(col)}
                        className={`badge ${col.active ? 'badge-success' : 'badge-danger'}`}
                        style={{ cursor: isOwner ? 'default' : 'pointer' }}
                        title={isOwner ? 'Primary Owner' : 'Click to toggle active access'}
                      >
                        {col.active ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                        {col.active ? 'Active' : 'Revoked'}
                      </button>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          onClick={() => openEditModal(col)}
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '5px 8px' }}
                          title="Edit Permissions"
                        >
                          <Edit2 size={13} />
                        </button>
                        {!isOwner && (
                          <HoldButton
                            size="xs"
                            holdTime={1100}
                            doneLabel="Removed"
                            title="Hold to remove colleague access"
                            icon={<Trash2 size={12} />}
                            onHold={() => performDelete(col)}
                          >
                            Remove
                          </HoldButton>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {/* Access Audit Log */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <Clock size={16} color="var(--accent-red)" />
            <span>Recent Access &amp; Sign-In Audit Log</span>
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Latest 25 events</span>
        </div>

        {auditLogs.length === 0 ? (
          <div style={{ padding: '16px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12.5 }}>
            No access events logged yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {auditLogs.slice(0, 10).map((log) => (
              <div
                key={log.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                  padding: '9px 14px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <StatusBadge
                    status={log.action}
                    variant={
                      log.action === 'GOOGLE_DENIED' || log.action === 'REVOKE_ACCESS'
                        ? 'danger'
                        : log.action === 'GOOGLE_LOGIN' || log.action === 'GRANT_ACCESS'
                        ? 'success'
                        : 'info'
                    }
                  />
                  <strong style={{ color: 'var(--text-primary)' }}>{log.targetEmail}</strong>
                  <span style={{ color: 'var(--text-secondary)' }}>{log.details}</span>
                </div>
                <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                  by {log.actorEmail} &bull; {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Colleague Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingId ? 'Edit Colleague Accessibility' : 'Grant Colleague Access'}
        maxWidth="680px"
      >
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {errorMsg && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--status-danger-bg)',
                border: '1px solid var(--status-danger-border)',
                color: 'var(--status-danger)',
                fontSize: 12.5,
              }}
            >
              {errorMsg}
            </div>
          )}

          <div className="responsive-grid-2">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Colleague Name *</label>
              <input
                type="text"
                required
                className="form-control"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Arjun Kumar"
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Google / Studio Email *</label>
              <input
                type="email"
                required
                disabled={Boolean(editingId)}
                className="form-control"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="colleague@gmail.com"
              />
            </div>
          </div>

          <div className="responsive-grid-2">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Role Preset</label>
              <GlideSelect
                fullWidth
                disabled={form.role === 'OWNER'}
                value={form.role}
                onChange={(val) => handleRoleChange(val)}
                options={[
                  ...(form.role === 'OWNER' ? [{ value: 'OWNER', label: 'OWNER' }] : []),
                  ...ROLES.map((r) => ({ value: r, label: r })),
                ]}
                ariaLabel="Role Preset"
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Department / Team</label>
              <input
                type="text"
                className="form-control"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="e.g. Print Farm, CAD, Sales"
              />
            </div>
          </div>

          {/* Auth Options */}
          <div
            style={{
              padding: 14,
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
              Sign-In Methods
            </div>
            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={form.allowGoogleLogin}
                  onChange={(e) => setForm({ ...form, allowGoogleLogin: e.target.checked })}
                  style={{ accentColor: 'var(--accent-red)', width: 15, height: 15 }}
                />
                <Mail size={14} color="var(--status-info)" /> Allow Login with Google
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={form.allowPasswordLogin}
                  onChange={(e) => setForm({ ...form, allowPasswordLogin: e.target.checked })}
                  style={{ accentColor: 'var(--accent-red)', width: 15, height: 15 }}
                />
                <KeyRound size={14} color="var(--text-muted)" /> Allow Password Login
              </label>
            </div>

            {form.allowPasswordLogin && (
              <div>
                <label className="form-label" style={{ marginBottom: 4 }}>
                  {editingId ? 'Set / Reset Password (leave blank to keep existing)' : 'Initial Password'}
                </label>
                <input
                  type="password"
                  className="form-control"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                />
              </div>
            )}
          </div>

          {/* Module Accessibility Matrix */}
          {form.role !== 'OWNER' && (
            <div
              style={{
                padding: 14,
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                  Module Accessibility
                </span>
                <button
                  type="button"
                  onClick={() => toggleModule('ALL')}
                  className={`pill-btn ${form.allowedModules.includes('ALL') ? 'active' : ''}`}
                  style={{ fontSize: 11, padding: '4px 10px', border: '1px solid var(--border-default)' }}
                >
                  {form.allowedModules.includes('ALL') ? '✓ Full Access Enabled' : 'Grant All Modules'}
                </button>
              </div>

              <div className="responsive-grid-2">
                {ACCESS_MODULE_GROUPS.map((grp) => {
                  const checked = form.allowedModules.includes('ALL') || form.allowedModules.includes(grp.id);
                  return (
                    <label
                      key={grp.id}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 9,
                        padding: '9px 11px',
                        borderRadius: 'var(--radius-xs)',
                        backgroundColor: 'var(--bg-card)',
                        border: checked ? '1px solid var(--accent-red-border)' : '1px solid var(--border-subtle)',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={form.allowedModules.includes('ALL')}
                        onChange={() => toggleModule(grp.id)}
                        style={{ accentColor: 'var(--accent-red)', marginTop: 2, width: 14, height: 14 }}
                      />
                      <div>
                        <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>{grp.label}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{grp.desc}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Action Capabilities */}
          {form.role !== 'OWNER' && (
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 12.5 }}>
                <input
                  type="checkbox"
                  checked={form.canEdit}
                  onChange={(e) => setForm({ ...form, canEdit: e.target.checked })}
                  style={{ accentColor: 'var(--accent-red)' }}
                />
                Can Create &amp; Edit Records
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 12.5 }}>
                <input
                  type="checkbox"
                  checked={form.canDelete}
                  onChange={(e) => setForm({ ...form, canDelete: e.target.checked })}
                  style={{ accentColor: 'var(--accent-red)' }}
                />
                Can Delete Records
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 12.5 }}>
                <input
                  type="checkbox"
                  checked={form.canViewFinancials}
                  onChange={(e) => setForm({ ...form, canViewFinancials: e.target.checked })}
                  style={{ accentColor: 'var(--accent-red)' }}
                />
                Can View Financials
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 12.5 }}>
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  style={{ accentColor: 'var(--accent-red)' }}
                />
                {form.active ? <Unlock size={13} color="var(--status-success)" /> : <Lock size={13} color="var(--status-danger)" />}
                Account Active
              </label>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
            <button type="button" onClick={() => setIsModalOpen(false)} className="btn btn-secondary btn-sm">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn btn-primary btn-sm">
              {saving ? 'Saving...' : editingId ? 'Update Permissions' : 'Grant Access'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
