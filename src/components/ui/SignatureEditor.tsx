'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  PenTool,
  Upload,
  Trash2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  RotateCcw,
  Check,
  Image as ImageIcon,
  ShieldAlert,
} from 'lucide-react';
import type { DocumentSignatureConfig } from '@/lib/settings';

interface SignatureStampBlockProps {
  config: DocumentSignatureConfig;
  companyName: string;
}

/**
 * Renders the commercial Authorized Signature / Company Stamp block
 * identically on document screen previews and generated PDFs.
 */
export function SignatureStampBlock({ config, companyName }: SignatureStampBlockProps) {
  const justify =
    config.align === 'left'
      ? 'flex-start'
      : config.align === 'center'
      ? 'center'
      : 'flex-end';
  const textAlign = config.align || 'right';
  const imgWidth = Math.round(145 * (config.scale || 1));
  const imgMaxHeight = Math.round(68 * (config.scale || 1));

  if (!config.enabled) {
    return (
      <div
        className="print-signature-col"
        style={{
          textAlign: 'right',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          alignItems: 'flex-end',
        }}
      >
        <div style={{ fontSize: 12, fontWeight: 700, color: '#171617' }}>
          For {companyName || 'LAYERS 3D'}
        </div>
        <div style={{ height: 34 }} />
        <div
          style={{
            width: 170,
            borderTop: '1px solid #94a3b8',
            paddingTop: 4,
            fontSize: 10.5,
            color: '#64748b',
          }}
        >
          Authorized Signatory
        </div>
      </div>
    );
  }

  return (
    <div
      className="print-signature-col"
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        alignItems: justify,
        textAlign,
      }}
    >
      <div style={{ fontSize: 11.5, fontWeight: 700, color: '#171617', marginBottom: 4 }}>
        For {companyName || 'LAYERS 3D'}
      </div>

      {/* Designated Electronic Signature / Stamp Area */}
      <div
        style={{
          minHeight: 62,
          minWidth: 185,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: justify,
          padding: '4px 0',
          position: 'relative',
        }}
      >
        {config.imageUrl ? (
          <img
            src={config.imageUrl}
            alt="Authorized Signature / Company Stamp"
            style={{
              width: imgWidth,
              maxWidth: '100%',
              maxHeight: imgMaxHeight,
              objectFit: 'contain',
              display: 'block',
              transform: `translate(${config.offsetX || 0}px, ${config.offsetY || 0}px)`,
              WebkitPrintColorAdjust: 'exact',
              printColorAdjust: 'exact',
            }}
          />
        ) : (
          <div
            style={{
              fontFamily: 'Georgia, serif',
              fontStyle: 'italic',
              fontSize: Math.round(18 * (config.scale || 1)),
              fontWeight: 600,
              color: '#0f172a',
              transform: `translate(${config.offsetX || 0}px, ${config.offsetY || 0}px)`,
              padding: '6px 4px',
            }}
          >
            {config.signatoryName || 'Authorized Signatory'}
          </div>
        )}
      </div>

      <div
        style={{
          width: 195,
          borderTop: '1px solid #64748b',
          paddingTop: 5,
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
        }}
      >
        <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0f172a' }}>
          {config.signatoryName || 'Authorized Signatory'}
        </div>
        {config.designation && (
          <div style={{ fontSize: 10.5, fontWeight: 600, color: '#475569' }}>
            {config.designation}
          </div>
        )}
        <div style={{ fontSize: 9.5, color: '#94a3b8', marginTop: 2 }}>
          Electronic Signature &bull; Commercial Issue
        </div>
      </div>
    </div>
  );
}

interface SignatureEditorProps {
  config: DocumentSignatureConfig;
  companyName: string;
  docLabel?: string;
  allowSaveAsDefault?: boolean;
  hasCustomOverride?: boolean;
  onSave: (
    nextConfig: DocumentSignatureConfig,
    options?: { saveAsStudioDefault?: boolean }
  ) => Promise<void> | void;
  onResetToDefault?: () => Promise<void> | void;
  onCancel?: () => void;
}

export function SignatureEditor({
  config,
  companyName,
  docLabel = 'Authorized E-Signature & Stamp',
  allowSaveAsDefault = true,
  hasCustomOverride = false,
  onSave,
  onResetToDefault,
  onCancel,
}: SignatureEditorProps) {
  const [draft, setDraft] = useState<DocumentSignatureConfig>(config);
  const [mode, setMode] = useState<'draw' | 'upload'>('draw');
  const [inkColor, setInkColor] = useState('#0f172a');
  const [strokeSize, setStrokeSize] = useState(2.8);
  const [removeWhiteBg, setRemoveWhiteBg] = useState(true);
  const [hasDrawnStroke, setHasDrawnStroke] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  // Setup crisp high-DPI canvas on mount / resize
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || mode !== 'draw') return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    }
    setHasDrawnStroke(false);
  }, [mode]);

  const getLocalCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getLocalCoords(e);
    lastPointRef.current = pt;

    const ctx = e.currentTarget.getContext('2d');
    if (ctx) {
      ctx.fillStyle = inkColor;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, strokeSize / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    setHasDrawnStroke(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = e.currentTarget.getContext('2d');
    const prev = lastPointRef.current;
    if (!ctx || !prev) return;

    const curr = getLocalCoords(e);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = strokeSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    const midX = (prev.x + curr.x) / 2;
    const midY = (prev.y + curr.y) / 2;
    ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
    ctx.lineTo(curr.x, curr.y);
    ctx.stroke();

    lastPointRef.current = curr;
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
    lastPointRef.current = null;
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
    setHasDrawnStroke(false);
  };

  const exportTrimmedCanvasPng = (): string | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const { width, height } = canvas;
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    let found = false;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const alpha = data[(y * width + x) * 4 + 3];
        if (alpha > 8) {
          found = true;
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (!found) return null;

    const pad = 12;
    const cropX = Math.max(0, minX - pad);
    const cropY = Math.max(0, minY - pad);
    const cropW = Math.min(width - cropX, maxX - minX + pad * 2);
    const cropH = Math.min(height - cropY, maxY - minY + pad * 2);

    const out = document.createElement('canvas');
    const maxOutW = 480;
    const ratio = cropW > maxOutW ? maxOutW / cropW : 1;
    out.width = Math.max(1, Math.round(cropW * ratio));
    out.height = Math.max(1, Math.round(cropH * ratio));
    const outCtx = out.getContext('2d');
    if (!outCtx) return null;

    outCtx.drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  };

  const handleApplyDrawnSignature = () => {
    const dataUrl = exportTrimmedCanvasPng();
    if (!dataUrl) return;
    setDraft((prev) => ({ ...prev, enabled: true, imageUrl: dataUrl }));
    setSavedNotice('Drawn signature applied to preview!');
  };

  const handleUploadStamp = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxW = 500;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);

        if (removeWhiteBg) {
          const frame = ctx.getImageData(0, 0, w, h);
          const pixels = frame.data;
          for (let i = 0; i < pixels.length; i += 4) {
            const r = pixels[i];
            const g = pixels[i + 1];
            const b = pixels[i + 2];
            if (r > 228 && g > 228 && b > 228) {
              const avg = (r + g + b) / 3;
              if (avg > 246) {
                pixels[i + 3] = 0;
              } else {
                const alphaFactor = (246 - avg) / 18;
                pixels[i + 3] = Math.round(pixels[i + 3] * Math.max(0, Math.min(1, alphaFactor)));
              }
            }
          }
          ctx.putImageData(frame, 0, 0);
        }

        const pngUrl = canvas.toDataURL('image/png');
        setDraft((prev) => ({ ...prev, enabled: true, imageUrl: pngUrl }));
        setSavedNotice('Stamp / signature PNG loaded into preview!');
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCommit = async (saveAsStudioDefault = false) => {
    setSaving(true);
    setSavedNotice(null);
    try {
      let nextDraft = draft;
      // Auto-capture canvas drawing if user drew on the pad without pressing "Apply Drawn"
      if (mode === 'draw' && hasDrawnStroke) {
        const autoCaptured = exportTrimmedCanvasPng();
        if (autoCaptured) {
          nextDraft = { ...draft, enabled: true, imageUrl: autoCaptured };
          setDraft(nextDraft);
        }
      }
      await onSave(nextDraft, { saveAsStudioDefault });
      setSavedNotice(
        saveAsStudioDefault
          ? 'Saved for this document & set as studio default!'
          : 'Signature settings saved!'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Enable/Disable & Header Strip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          padding: '12px 14px',
          borderRadius: 'var(--radius-sm)',
          backgroundColor: 'var(--bg-surface-elevated)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
            {docLabel}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
            Toggle signature/stamp visibility and customize layout for PDF export.
          </div>
        </div>

        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            cursor: 'pointer',
            fontSize: 12.5,
            fontWeight: 700,
            color: draft.enabled ? 'var(--status-success)' : 'var(--text-muted)',
          }}
        >
          <input
            type="checkbox"
            checked={draft.enabled}
            onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
            style={{ width: 18, height: 18, accentColor: 'var(--accent-red)' }}
          />
          {draft.enabled ? 'Signature Enabled' : 'Signature Hidden'}
        </label>
      </div>

      {/* Mode Switch Tabs: Draw vs Upload PNG Stamp */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="pill-group">
          <button
            type="button"
            className={`pill-btn ${mode === 'draw' ? 'active' : ''}`}
            onClick={() => setMode('draw')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <PenTool size={13} /> Draw Signature
          </button>
          <button
            type="button"
            className={`pill-btn ${mode === 'upload' ? 'active' : ''}`}
            onClick={() => setMode('upload')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Upload size={13} /> Upload Stamp / PNG
          </button>
        </div>

        {draft.imageUrl && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setDraft({ ...draft, imageUrl: '' })}
            style={{ color: 'var(--status-danger)', fontSize: 12 }}
          >
            <Trash2 size={13} /> Remove Image
          </button>
        )}
      </div>

      {/* Draw Pad */}
      {mode === 'draw' && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            padding: 12,
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' }}>Ink:</span>
              {[
                { label: 'Obsidian', hex: '#0f172a' },
                { label: 'Navy', hex: '#1e3a8a' },
                { label: 'Crimson Stamp', hex: '#dc143c' },
              ].map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setInkColor(c.hex)}
                  title={c.label}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    backgroundColor: c.hex,
                    border: inkColor === c.hex ? '2px solid var(--text-primary)' : '2px solid transparent',
                    outline: inkColor === c.hex ? '2px solid var(--bg-card)' : 'none',
                    cursor: 'pointer',
                  }}
                />
              ))}

              <select
                className="form-control"
                value={strokeSize}
                onChange={(e) => setStrokeSize(Number(e.target.value))}
                style={{ width: 'auto', padding: '4px 8px', fontSize: 12, minHeight: 32 }}
                aria-label="Pen thickness"
              >
                <option value={2}>Fine</option>
                <option value={2.8}>Medium</option>
                <option value={4}>Bold</option>
              </select>
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleClearCanvas}>
                <RotateCcw size={13} /> Clear
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleApplyDrawnSignature}
                disabled={!hasDrawnStroke}
              >
                <Check size={13} /> Apply Drawing
              </button>
            </div>
          </div>

          {/* Transparent checkered paper look for clear drawing visibility in dark & light themes */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              backgroundColor: '#ffffff',
              backgroundImage:
                'radial-gradient(rgba(15, 23, 42, 0.08) 1px, transparent 1px)',
              backgroundSize: '12px 12px',
              borderRadius: 10,
              border: '1px dashed #94a3b8',
              overflow: 'hidden',
            }}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{
                width: '100%',
                height: 150,
                display: 'block',
                touchAction: 'none',
                cursor: 'crosshair',
              }}
            />
            {!hasDrawnStroke && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'none',
                  fontSize: 12,
                  color: '#94a3b8',
                }}
              >
                Sign here with finger, stylus, or mouse
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upload Stamp / PNG */}
      {mode === 'upload' && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            padding: 14,
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleUploadStamp}
            style={{ display: 'none' }}
          />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            <ImageIcon size={16} /> Choose Signature or Company Stamp (PNG / JPG)
          </button>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={removeWhiteBg}
              onChange={(e) => setRemoveWhiteBg(e.target.checked)}
              style={{ accentColor: 'var(--accent-red)' }}
            />
            Auto-remove white paper background (ideal for scanned stamps or signatures)
          </label>
        </div>
      )}

      {/* Signatory Identity & Position/Size Controls */}
      <div className="responsive-form-grid-2">
        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label">Authorized Signatory Name</label>
          <input
            type="text"
            className="form-control"
            value={draft.signatoryName}
            onChange={(e) => setDraft({ ...draft, signatoryName: e.target.value })}
            placeholder="e.g. PrintXO Director"
          />
        </div>

        <div className="form-group" style={{ margin: 0 }}>
          <label className="form-label">Designation / Title</label>
          <input
            type="text"
            className="form-control"
            value={draft.designation}
            onChange={(e) => setDraft({ ...draft, designation: e.target.value })}
            placeholder="e.g. Managing Director"
          />
        </div>
      </div>

      {/* Alignment, Resize & Fine Nudge */}
      <div
        style={{
          padding: 12,
          borderRadius: 'var(--radius-sm)',
          backgroundColor: 'var(--bg-surface-elevated)',
          border: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
            Position in Signature Area
          </span>
          <div className="pill-group" style={{ padding: 2 }}>
            {(['left', 'center', 'right'] as const).map((pos) => (
              <button
                key={pos}
                type="button"
                className={`pill-btn ${draft.align === pos ? 'active' : ''}`}
                onClick={() => setDraft({ ...draft, align: pos })}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px' }}
              >
                {pos === 'left' ? <AlignLeft size={13} /> : pos === 'center' ? <AlignCenter size={13} /> : <AlignRight size={13} />}
                <span style={{ textTransform: 'capitalize' }}>{pos}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="responsive-form-grid-3">
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 4 }}>
              <span>Size / Scale</span>
              <strong>{Math.round((draft.scale || 1) * 100)}%</strong>
            </div>
            <input
              type="range"
              min={0.5}
              max={1.6}
              step={0.05}
              value={draft.scale || 1}
              onChange={(e) => setDraft({ ...draft, scale: Number(e.target.value) })}
              style={{ width: '100%', accentColor: 'var(--accent-red)' }}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 4 }}>
              <span>Horizontal Offset</span>
              <strong>{draft.offsetX || 0}px</strong>
            </div>
            <input
              type="range"
              min={-40}
              max={40}
              step={2}
              value={draft.offsetX || 0}
              onChange={(e) => setDraft({ ...draft, offsetX: Number(e.target.value) })}
              style={{ width: '100%', accentColor: 'var(--accent-red)' }}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 4 }}>
              <span>Vertical Offset</span>
              <strong>{draft.offsetY || 0}px</strong>
            </div>
            <input
              type="range"
              min={-20}
              max={20}
              step={2}
              value={draft.offsetY || 0}
              onChange={(e) => setDraft({ ...draft, offsetY: Number(e.target.value) })}
              style={{ width: '100%', accentColor: 'var(--accent-red)' }}
            />
          </div>
        </div>
      </div>

      {/* Live Paper Preview */}
      <div
        style={{
          backgroundColor: '#ffffff',
          color: '#0f172a',
          padding: '16px 20px',
          borderRadius: 12,
          border: '1px solid #cbd5e1',
          boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.04)',
        }}
      >
        <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', color: '#94a3b8', marginBottom: 8 }}>
          Document Print Preview
        </div>
        <SignatureStampBlock config={draft} companyName={companyName} />
      </div>

      {/* Advisory Notice */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 8,
          fontSize: 11,
          color: 'var(--text-muted)',
          lineHeight: 1.45,
        }}
      >
        <ShieldAlert size={14} style={{ flexShrink: 0, marginTop: 1 }} />
        <span>
          Standard electronic commercial signature &amp; company stamp image for proposals and invoices (not a cryptographically certified digital signature).
        </span>
      </div>

      {savedNotice && (
        <div
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            backgroundColor: 'var(--status-success-bg)',
            border: '1px solid var(--status-success-border)',
            color: 'var(--status-success)',
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          {savedNotice}
        </div>
      )}

      {/* Action Buttons */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end', paddingTop: 4 }}>
        {onCancel && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel}>
            Close
          </button>
        )}
        {hasCustomOverride && onResetToDefault && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onResetToDefault}
            disabled={saving}
          >
            <RotateCcw size={13} /> Use Studio Default
          </button>
        )}
        {allowSaveAsDefault && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => handleCommit(true)}
            disabled={saving}
          >
            Save as Studio Default
          </button>
        )}
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => handleCommit(false)}
          disabled={saving}
        >
          <Check size={14} /> {saving ? 'Saving...' : 'Save Signature'}
        </button>
      </div>
    </div>
  );
}
