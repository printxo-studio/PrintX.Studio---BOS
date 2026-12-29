'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  X,
  Send,
  TrendingUp,
  Cpu,
  Disc,
  FileText,
  ArrowRight,
  RefreshCw,
  Zap,
  ShieldCheck,
  KeyRound,
  CheckCircle2,
  Unlink,
} from 'lucide-react';
import GlideSelect from '@/components/ui/GlideSelect';

interface AiRecommendation {
  category: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  insight: string;
  actionLabel: string;
  href: string;
}

interface AiAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const QUICK_PROMPTS = [
  { id: 'overview', label: 'Full Studio Audit', prompt: 'Give me an overall shop-floor & financial optimization briefing.' },
  { id: 'margins', label: 'Margin & Cash Leaks', prompt: 'Where can we improve profit margins and cash flow right now?' },
  { id: 'production', label: 'Farm Bottlenecks', prompt: 'Analyze print farm bottlenecks, queue backlog, and failure rate.' },
  { id: 'inventory', label: 'Spool & Stock Risks', prompt: 'Which filament spools or workshop consumables need immediate attention?' },
  { id: 'sales', label: 'Quote Conversion', prompt: 'How can we convert more open quotes and CRM leads?' },
];

export function AiAssistantDrawer({ isOpen, onClose }: AiAssistantDrawerProps) {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState('');
  const [engine, setEngine] = useState<'openai-linked' | 'gemini-free' | 'telemetry-analyzer'>('telemetry-analyzer');
  const [activeModel, setActiveModel] = useState<string>('');
  const [recommendations, setRecommendations] = useState<AiRecommendation[]>([]);
  const [quota, setQuota] = useState({ used: 0, limit: 25, remaining: 25 });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  // OpenAI Account Linking State
  const [showOpenAiPanel, setShowOpenAiPanel] = useState(false);
  const [openAiStatus, setOpenAiStatus] = useState<{
    linked: boolean;
    enabled: boolean;
    maskedKey: string | null;
    model: string;
  }>({ linked: false, enabled: false, maskedKey: null, model: 'gpt-4o-mini' });
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [selectedModel, setSelectedModel] = useState('gpt-4o-mini');
  const [savingKey, setSavingKey] = useState(false);
  const [keyMessage, setKeyMessage] = useState<string | null>(null);

  const loadAiConfig = async () => {
    try {
      const res = await fetch('/api/ai/config');
      if (res.ok) {
        const data = await res.json();
        setOpenAiStatus({
          linked: Boolean(data.linked),
          enabled: Boolean(data.enabled),
          maskedKey: data.maskedKey || null,
          model: data.model || 'gpt-4o-mini',
        });
        setSelectedModel(data.model || 'gpt-4o-mini');
      }
    } catch {}
  };

  const handleLinkOpenAi = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingKey(true);
    setKeyMessage(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(apiKeyInput.trim() ? { apiKey: apiKeyInput.trim() } : {}),
          model: selectedModel,
          enabled: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setKeyMessage(data.error || 'Failed to link OpenAI account');
      } else {
        setOpenAiStatus({
          linked: Boolean(data.linked),
          enabled: Boolean(data.enabled),
          maskedKey: data.maskedKey,
          model: data.model || selectedModel,
        });
        setApiKeyInput('');
        setKeyMessage('OpenAI account linked successfully!');
        setShowOpenAiPanel(false);
        runAnalysis('overview', '');
      }
    } catch (err: any) {
      setKeyMessage(err?.message || 'Error linking OpenAI');
    } finally {
      setSavingKey(false);
    }
  };

  const handleUnlinkOpenAi = async () => {
    setSavingKey(true);
    setKeyMessage(null);
    try {
      const res = await fetch('/api/ai/config', { method: 'DELETE' });
      if (res.ok) {
        setOpenAiStatus({ linked: false, enabled: false, maskedKey: null, model: 'gpt-4o-mini' });
        setKeyMessage('OpenAI account unlinked successfully. Switched back to Free Tier.');
      } else {
        const data = await res.json().catch(() => ({}));
        setKeyMessage(data?.error || 'Failed to unlink OpenAI account.');
      }
    } catch {
      setKeyMessage('Network error while unlinking OpenAI.');
    } finally {
      setSavingKey(false);
    }
  };

  const runAnalysis = async (focusId = 'overview', customPrompt = '') => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ focus: focusId, prompt: customPrompt }),
      });
      const data = await res.json();
      if (data.quota) setQuota(data.quota);
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Unable to generate AI insight');
      } else {
        setSummary(data.summary);
        setEngine(data.engine);
        setActiveModel(data.model || '');
        setRecommendations(data.recommendations || []);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error calling AI Insights');
    } finally {
      setLoading(false);
      setHasLoadedOnce(true);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadAiConfig();
      if (!hasLoadedOnce) {
        runAnalysis('overview', '');
      }
    }
  }, [isOpen, hasLoadedOnce]);

  if (!isOpen) return null;

  const quotaPct = quota.limit > 0 ? Math.min(100, Math.max(0, Math.round((quota.remaining / quota.limit) * 100))) : 0;
  const engineLabel =
    engine === 'openai-linked'
      ? `OpenAI (${activeModel || openAiStatus.model})`
      : engine === 'gemini-free'
      ? 'Gemini Flash (Free Tier)'
      : 'Studio Telemetry AI Engine';

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(10, 10, 14, 0.45)',
        backdropFilter: 'blur(4px)',
        zIndex: 1100,
        display: 'flex',
        justifyContent: 'flex-end',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(500px, 100vw)',
          height: '100vh',
          backgroundColor: 'var(--bg-card)',
          borderLeft: '1px solid var(--border-subtle)',
          boxShadow: 'var(--shadow-float)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: 'var(--bg-surface)',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                backgroundColor: 'var(--accent-red-subtle)',
                color: 'var(--accent-red)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Sparkles size={18} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)' }}>
                LAYERS AI Advisor
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span>{engineLabel}</span>
                <span>&bull;</span>
                <span style={{ color: openAiStatus.linked ? 'var(--status-info)' : 'var(--status-success)', fontWeight: 600 }}>
                  {openAiStatus.linked ? 'OpenAI Linked' : 'Free Limit'}
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => {
                setShowOpenAiPanel((prev) => !prev);
                setKeyMessage(null);
              }}
              className={`btn btn-sm ${openAiStatus.linked ? 'btn-secondary' : 'btn-primary'}`}
              style={{ fontSize: 11.5, padding: '5px 11px' }}
              title="Link or manage OpenAI account"
            >
              <KeyRound size={12} />
              {openAiStatus.linked ? 'OpenAI' : 'Link OpenAI'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost btn-sm"
              style={{ padding: 6 }}
              aria-label="Close AI Advisor"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {/* Link OpenAI Account Panel */}
        {showOpenAiPanel && (
          <form
            onSubmit={handleLinkOpenAi}
            style={{
              padding: '14px 20px',
              backgroundColor: 'var(--bg-surface-elevated)',
              borderBottom: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                OpenAI Account Connection
              </div>
              {openAiStatus.linked && (
                <span className="badge badge-success" style={{ fontSize: 10 }}>
                  <CheckCircle2 size={10} /> {openAiStatus.maskedKey}
                </span>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 8 }}>
              <input
                type="password"
                className="form-control"
                placeholder={openAiStatus.linked ? 'Replace sk-... API key (optional)' : 'Paste OpenAI API key (sk-...)'}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                required={!openAiStatus.linked}
                style={{ height: 36, fontSize: 12.5, fontFamily: 'monospace' }}
              />
              <GlideSelect
                size="sm"
                fullWidth
                value={selectedModel}
                onChange={(val) => setSelectedModel(val)}
                options={[
                  { value: 'gpt-4o-mini', label: 'gpt-4o-mini', tag: 'Fast' },
                  { value: 'gpt-4.1-mini', label: 'gpt-4.1-mini', tag: 'Smart' },
                  { value: 'gpt-4o', label: 'gpt-4o', tag: 'Pro' },
                ]}
                ariaLabel="OpenAI Model"
              />
            </div>

            {keyMessage && (
              <div style={{ fontSize: 11.5, color: keyMessage.includes('success') ? 'var(--status-success)' : 'var(--accent-red)', fontWeight: 600 }}>
                {keyMessage}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Stored securely in studio settings database
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                {openAiStatus.linked && (
                  <button
                    type="button"
                    disabled={savingKey}
                    onClick={handleUnlinkOpenAi}
                    className="btn btn-danger btn-sm"
                    style={{ fontSize: 11.5, padding: '5px 10px' }}
                  >
                    <Unlink size={12} /> Unlink
                  </button>
                )}
                <button type="submit" disabled={savingKey} className="btn btn-primary btn-sm" style={{ fontSize: 11.5, padding: '5px 12px' }}>
                  {savingKey ? 'Verifying...' : openAiStatus.linked ? 'Update' : 'Connect OpenAI'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Free Daily Limit Meter */}
        <div
          style={{
            padding: '10px 20px',
            backgroundColor: 'var(--bg-surface-elevated)',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 5 }}>
            <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
              {openAiStatus.linked ? `OpenAI Linked (${openAiStatus.maskedKey}) • Daily Safeguard` : 'Daily Free Analysis Allowance'}
            </span>
            <span style={{ fontWeight: 700, color: quota.remaining <= 3 ? 'var(--accent-red)' : 'var(--text-primary)' }}>
              {quota.remaining} / {quota.limit} left today
            </span>
          </div>
          <div style={{ height: 5, borderRadius: 999, backgroundColor: 'var(--chart-track)', overflow: 'hidden' }}>
            <div
              style={{
                width: `${quotaPct}%`,
                height: '100%',
                background: 'linear-gradient(90deg, var(--accent-red), #10B981)',
                borderRadius: 999,
                transition: 'width 0.3s ease',
              }}
            />
          </div>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Quick Topic Chips */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', marginBottom: 8 }}>
              Instant Diagnostic Scans
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp.id}
                  type="button"
                  disabled={loading || quota.remaining === 0}
                  onClick={() => runAnalysis(qp.id, qp.prompt)}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: 11.5, padding: '5px 11px' }}
                >
                  <Zap size={12} color="var(--accent-red)" /> {qp.label}
                </button>
              ))}
            </div>
          </div>

          {errorMsg && (
            <div
              style={{
                padding: '12px 14px',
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

          {/* Executive Insight Summary */}
          <div className="card" style={{ padding: '14px 16px', backgroundColor: 'var(--bg-surface-elevated)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-red)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <TrendingUp size={14} /> Operational Intelligence Brief
              </span>
              <button
                type="button"
                disabled={loading || quota.remaining === 0}
                onClick={() => runAnalysis('overview', prompt)}
                className="btn btn-ghost btn-sm"
                style={{ padding: '3px 7px', fontSize: 11 }}
              >
                <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> Refresh
              </button>
            </div>
            <p style={{ fontSize: 13, lineHeight: 1.55, color: 'var(--text-primary)', margin: 0, whiteSpace: 'pre-line' }}>
              {loading ? 'Analyzing live ERP, production & ledger telemetry...' : summary || 'Ask a question or pick a diagnostic scan above.'}
            </p>
          </div>

          {/* Recommendations Stack */}
          {recommendations.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
                Prioritized Action Recommendations ({recommendations.length})
              </div>
              {recommendations.map((rec, idx) => (
                <div
                  key={idx}
                  className="card"
                  style={{
                    padding: '13px 15px',
                    borderLeft: `3px solid ${
                      rec.priority === 'HIGH'
                        ? 'var(--accent-red)'
                        : rec.priority === 'MEDIUM'
                        ? 'var(--status-warning)'
                        : 'var(--status-success)'
                    }`,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                    <span className="badge badge-neutral" style={{ fontSize: 10 }}>
                      {rec.category === 'PRODUCTION' ? <Cpu size={10} /> : rec.category === 'INVENTORY' ? <Disc size={10} /> : rec.category === 'QUALITY' ? <ShieldCheck size={10} /> : <FileText size={10} />}
                      {rec.category}
                    </span>
                    <span
                      className={`badge ${rec.priority === 'HIGH' ? 'badge-danger' : rec.priority === 'MEDIUM' ? 'badge-warning' : 'badge-success'}`}
                      style={{ fontSize: 9.5 }}
                    >
                      {rec.priority} IMPACT
                    </span>
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
                    {rec.title}
                  </div>
                  <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: '0 0 10px 0', lineHeight: 1.45 }}>
                    {rec.insight}
                  </p>
                  <Link
                    href={rec.href}
                    onClick={onClose}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      fontSize: 12,
                      fontWeight: 700,
                      color: 'var(--accent-red)',
                      textDecoration: 'none',
                    }}
                  >
                    {rec.actionLabel} <ArrowRight size={13} />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Custom Question Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!prompt.trim() || loading) return;
            runAnalysis('custom', prompt.trim());
          }}
          style={{
            padding: '14px 18px',
            borderTop: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            display: 'flex',
            gap: 8,
            alignItems: 'center',
          }}
        >
          <input
            type="text"
            className="form-control"
            placeholder="Ask AI about pricing, margins, machines, spools..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            style={{ flex: 1, borderRadius: 'var(--radius-full)', height: 38 }}
          />
          <button
            type="submit"
            disabled={loading || !prompt.trim() || quota.remaining === 0}
            className="btn btn-primary btn-sm"
            style={{ height: 38, padding: '0 14px' }}
          >
            <Send size={14} />
          </button>
        </form>
      </div>
    </div>
  );
}

export default AiAssistantDrawer;
