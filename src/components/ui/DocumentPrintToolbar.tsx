'use client';

import React, { useState } from 'react';
import { Printer, PenTool, Share2, Check, Eye, EyeOff } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { SignatureEditor } from '@/components/ui/SignatureEditor';
import type { DocumentSignatureConfig } from '@/lib/settings';

interface DocumentPrintToolbarProps {
  subtitle: React.ReactNode;
  docType: 'QUOTE' | 'INVOICE';
  docId: string;
  docNumber: string;
  companyName: string;
  sigConfig: DocumentSignatureConfig;
  hasCustomOverride: boolean;
  onSigChange: (next: DocumentSignatureConfig, custom: boolean) => void;
}

export function DocumentPrintToolbar({
  subtitle,
  docType,
  docId,
  docNumber,
  companyName,
  sigConfig,
  hasCustomOverride,
  onSigChange,
}: DocumentPrintToolbarProps) {
  const [isSigModalOpen, setIsSigModalOpen] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [copied, setCopied] = useState(false);

  const persistSignature = async (
    nextConfig: DocumentSignatureConfig,
    options?: { saveAsStudioDefault?: boolean; resetToDefault?: boolean }
  ) => {
    const res = await fetch('/api/documents/signature', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        docType,
        docId,
        config: nextConfig,
        saveAsStudioDefault: options?.saveAsStudioDefault,
        resetToDefault: options?.resetToDefault,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.config) {
        onSigChange(data.config, Boolean(data.hasCustomOverride));
      }
    }
  };

  const handleQuickToggle = async () => {
    setToggling(true);
    try {
      await persistSignature({ ...sigConfig, enabled: !sigConfig.enabled });
    } finally {
      setToggling(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    const title = `${docType === 'QUOTE' ? 'Quotation' : 'Invoice'} ${docNumber} — ${companyName}`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, url: shareUrl });
        return;
      } catch {
        // User canceled share or unsupported context; fallback to copy
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {}
  };

  return (
    <>
      <div
        className="no-print print-toolbar"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          marginBottom: 24,
          paddingBottom: 14,
          borderBottom: '1px solid #e2e8f0',
        }}
      >
        <div style={{ fontSize: 12.5, color: '#475569', flex: '1 1 200px' }}>
          {subtitle}
        </div>

        <div
          className="print-toolbar-actions"
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <button
            type="button"
            onClick={handleQuickToggle}
            disabled={toggling}
            style={{
              backgroundColor: sigConfig.enabled ? '#ecfdf5' : '#f1f5f9',
              color: sigConfig.enabled ? '#047857' : '#475569',
              border: `1px solid ${sigConfig.enabled ? '#a7f3d0' : '#cbd5e1'}`,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: '7px 12px',
              borderRadius: 8,
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 12,
            }}
            title="Enable or disable electronic signature on this document"
          >
            {sigConfig.enabled ? <Eye size={14} /> : <EyeOff size={14} />}
            <span>{sigConfig.enabled ? 'Sign: ON' : 'Sign: OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsSigModalOpen(true)}
            style={{
              backgroundColor: '#f8fafc',
              color: '#0f172a',
              border: '1px solid #cbd5e1',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: '7px 12px',
              borderRadius: 8,
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 12,
            }}
          >
            <PenTool size={14} /> Sign / Stamp
          </button>

          <button
            type="button"
            onClick={handleShare}
            style={{
              backgroundColor: '#f8fafc',
              color: '#0f172a',
              border: '1px solid #cbd5e1',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: '7px 12px',
              borderRadius: 8,
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 12,
            }}
          >
            {copied ? <Check size={14} color="#059669" /> : <Share2 size={14} />}
            <span>{copied ? 'Link Copied' : 'Share'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            style={{
              backgroundColor: '#e11d48',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: '7px 14px',
              borderRadius: 8,
              cursor: 'pointer',
              border: 'none',
              fontWeight: 700,
              fontSize: 12.5,
            }}
          >
            <Printer size={14} /> Print / Save PDF
          </button>
        </div>
      </div>

      <Modal
        isOpen={isSigModalOpen}
        onClose={() => setIsSigModalOpen(false)}
        title={`E-Signature & Company Stamp — ${docNumber}`}
        maxWidth="660px"
      >
        <SignatureEditor
          config={sigConfig}
          companyName={companyName}
          docLabel={`${docType === 'QUOTE' ? 'Quotation' : 'Invoice'} ${docNumber}`}
          allowSaveAsDefault={true}
          hasCustomOverride={hasCustomOverride}
          onSave={async (next, opts) => {
            await persistSignature(next, opts);
            setIsSigModalOpen(false);
          }}
          onResetToDefault={async () => {
            await persistSignature(sigConfig, { resetToDefault: true });
            setIsSigModalOpen(false);
          }}
          onCancel={() => setIsSigModalOpen(false)}
        />
      </Modal>
    </>
  );
}
