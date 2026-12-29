'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { formatCurrency } from '@/lib/calculations';
import { DocumentPrintToolbar } from '@/components/ui/DocumentPrintToolbar';
import { SignatureStampBlock } from '@/components/ui/SignatureEditor';
import type { DocumentSignatureConfig } from '@/lib/settings';

const DEFAULT_SIG: DocumentSignatureConfig = {
  enabled: true,
  imageUrl: '',
  signatoryName: 'Authorized Signatory',
  designation: 'Studio Director',
  align: 'right',
  scale: 1,
  offsetX: 0,
  offsetY: 0,
};

export default function InvoicePrintPage() {
  const params = useParams();
  const [invoice, setInvoice] = useState<any | null>(null);
  const [settings, setSettings] = useState<any | null>(null);
  const [sigConfig, setSigConfig] = useState<DocumentSignatureConfig>(DEFAULT_SIG);
  const [hasCustomSig, setHasCustomSig] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!params.id) return;
    Promise.all([
      fetch(`/api/finance/invoices/${params.id}`).then((res) => (res.ok ? res.json() : null)),
      fetch('/api/settings').then((res) => (res.ok ? res.json() : null)),
      fetch(`/api/documents/signature?docType=INVOICE&docId=${params.id}`).then((res) => (res.ok ? res.json() : null)),
    ]).then(([invData, settsData, sigData]) => {
      setInvoice(invData);
      if (settsData && settsData.settings) {
        setSettings(settsData.settings);
      }
      if (sigData?.config) {
        setSigConfig(sigData.config);
        setHasCustomSig(Boolean(sigData.hasCustomOverride));
      }
      setLoading(false);
    });
  }, [params.id]);

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>Loading invoice...</div>;
  if (!invoice) return <div style={{ padding: 40, textAlign: 'center' }}>Invoice not found.</div>;

  const isGst = settings?.gstEnabled || false;
  const companyGstin = settings?.gstin || '';
  const invoiceTitle = isGst
    ? (settings?.invoiceTypeWithGst || 'TAX INVOICE')
    : (settings?.invoiceTypeWithoutGst || 'BILL OF SUPPLY / COMMERCIAL INVOICE');

  return (
    <div
      className="print-sheet"
      style={{
        maxWidth: 820,
        margin: '0 auto',
        padding: '36px 40px',
        backgroundColor: '#ffffff',
        color: '#0f172a',
        fontFamily: 'Inter, -apple-system, sans-serif',
        minHeight: '100vh',
        boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
      }}
    >
      {/* Print Toolbar */}
      <DocumentPrintToolbar
        subtitle={
          <>
            Invoice Preview &bull; Mode:{' '}
            <strong style={{ color: isGst ? '#15803d' : '#e11d48' }}>
              {isGst ? 'Full GST Mode (Tax Invoice)' : 'Non-GST Mode (Bill of Supply)'}
            </strong>
          </>
        }
        docType="INVOICE"
        docId={String(params.id || '')}
        docNumber={invoice.invoiceNumber}
        companyName={settings?.legalName || settings?.companyName || 'LAYERS 3D'}
        sigConfig={sigConfig}
        hasCustomOverride={hasCustomSig}
        onSigChange={(next, custom) => {
          setSigConfig(next);
          setHasCustomSig(custom);
        }}
      />

      {/* DOCUMENT HEADER */}
      <div
        className="print-doc-header"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 28 }}
      >
        <div className="print-company-col" style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <div
              className="print-logo-box"
              style={{
                width: 200,
                height: 54,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-start',
                marginBottom: 6,
              }}
            >
              <img
                src={settings?.logoUrl || '/logo.png'}
                alt="LAYERS 3D"
                style={{ height: 54, width: 'auto', maxWidth: '100%', objectFit: 'contain' }}
              />
            </div>
          </div>
          <div style={{ fontSize: 11.5, color: '#64748b', lineHeight: 1.45 }}>
            {settings?.address || 'Industrial Area, Phase II'}, {settings?.city || 'Bangalore'} - {settings?.pincode || '560058'}
            <br />
            {isGst && companyGstin && (
              <span>
                GSTIN: <strong style={{ fontFamily: 'monospace', color: '#0f172a' }}>{companyGstin}</strong> &bull;{' '}
              </span>
            )}
            Email: {settings?.email || 'printxo.studio@gmail.com'}
          </div>
        </div>

        <div className="print-doc-meta" style={{ textAlign: 'right', maxWidth: 340 }}>
          <div className="print-doc-title" style={{ fontSize: 20, fontWeight: 900, color: '#090a0c', letterSpacing: '0.04em', overflowWrap: 'break-word' }}>
            {invoiceTitle}
          </div>
          <div style={{ fontSize: 14, fontWeight: 800, color: '#e11d48', fontFamily: 'monospace', marginTop: 2 }}>
            {invoice.invoiceNumber}
          </div>
          <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>
            Invoice Date: <strong>{new Date(invoice.invoiceDate).toLocaleDateString('en-IN')}</strong>
            <br />
            Due Date: <strong>{new Date(invoice.dueDate).toLocaleDateString('en-IN')}</strong>
          </div>
          <div style={{ marginTop: 6 }}>
            <span
              style={{
                padding: '3px 8px',
                borderRadius: 4,
                fontSize: 11,
                fontWeight: 700,
                backgroundColor: invoice.status === 'PAID' ? '#dcfce7' : '#fef3c7',
                color: invoice.status === 'PAID' ? '#15803d' : '#b45309',
                border: '1px solid currentColor',
              }}
            >
              {invoice.status}
            </span>
          </div>
        </div>
      </div>

      {/* BILL TO & SHIP TO */}
      <div
        className="print-info-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 20,
          backgroundColor: '#f8fafc',
          padding: '16px 20px',
          borderRadius: 6,
          border: '1px solid #e2e8f0',
          marginBottom: 28,
          fontSize: 12.5,
        }}
      >
        <div>
          <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', color: '#94a3b8', marginBottom: 4 }}>
            Billed To:
          </div>
          <div style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>{invoice.customer.name}</div>
          {invoice.customer.company && (
            <div style={{ fontWeight: 600, color: '#334155' }}>{invoice.customer.company}</div>
          )}
          <div style={{ color: '#64748b', marginTop: 2 }}>{invoice.billingAddress || 'Bangalore, Karnataka'}</div>
          {invoice.gstin && isGst && (
            <div style={{ marginTop: 4 }}>
              Customer GSTIN: <strong style={{ fontFamily: 'monospace' }}>{invoice.gstin}</strong>
            </div>
          )}
        </div>

        <div>
          <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', color: '#94a3b8', marginBottom: 4 }}>
            Shipped To:
          </div>
          <div style={{ color: '#334155' }}>{invoice.shippingAddress || invoice.billingAddress || 'Same as billing'}</div>
          <div style={{ marginTop: 8, fontSize: 12 }}>
            <span style={{ color: '#64748b' }}>Terms of Payment:</span>{' '}
            <strong>{invoice.paymentTerms || 'Due on Receipt'}</strong>
          </div>
        </div>
      </div>

      {/* INVOICE ITEMS TABLE */}
      <div className="print-table-wrap">
        <table
          className="print-items-table"
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: 12.5,
            marginBottom: 24,
          }}
        >
        <thead>
          <tr className="print-table-head-row" style={{ backgroundColor: '#0f172a', color: '#ffffff' }}>
            <th style={{ padding: '10px 12px', textAlign: 'left' }}>#</th>
            <th style={{ padding: '10px 12px', textAlign: 'left' }}>Description of Goods / Services</th>
            <th style={{ padding: '10px 12px', textAlign: 'center' }}>HSN/SAC</th>
            <th style={{ padding: '10px 12px', textAlign: 'center' }}>Qty</th>
            <th style={{ padding: '10px 12px', textAlign: 'right' }}>Rate</th>
            <th style={{ padding: '10px 12px', textAlign: 'right' }}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((item: any, idx: number) => (
            <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
              <td style={{ padding: '12px', color: '#64748b' }}>{idx + 1}</td>
              <td style={{ padding: '12px', fontWeight: 600 }}>{item.description}</td>
              <td style={{ padding: '12px', textAlign: 'center', fontFamily: 'monospace', color: '#64748b' }}>
                {item.hsnSacCode || '8477'}
              </td>
              <td style={{ padding: '12px', textAlign: 'center', fontWeight: 600 }}>{item.quantity}</td>
              <td style={{ padding: '12px', textAlign: 'right', fontFamily: 'monospace' }}>
                ₹{item.rate}
              </td>
              <td style={{ padding: '12px', textAlign: 'right', fontWeight: 700, fontFamily: 'monospace' }}>
                ₹{item.amount}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>

      {/* TOTALS & TAX BREAKDOWN (CGST/SGST/IGST OR NON-GST) */}
      <div className="print-totals-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 32 }}>
        {/* Bank & UPI Transfer Details */}
        <div
          className="print-bank-box"
          style={{
            maxWidth: 340,
            padding: '12px 16px',
            backgroundColor: '#f8fafc',
            borderRadius: 6,
            border: '1px solid #e2e8f0',
            fontSize: 11.5,
            lineHeight: 1.6,
          }}
        >
          <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: 4 }}>
            Payment &amp; Billing Contact:
          </div>
          <div>Account Name: <strong>{settings?.legalName || settings?.companyName || 'LAYERS 3D'}</strong></div>
          <div>Email: <strong>{settings?.email || '—'}</strong></div>
          <div>Phone: <strong>{settings?.phone || '—'}</strong></div>
          <div style={{ color: '#64748b', marginTop: 4, fontSize: 10.5 }}>
            Please reference invoice number <strong>{invoice.invoiceNumber}</strong> with your transfer.
          </div>
        </div>

        {/* Totals Column */}
        <div className="print-totals-box" style={{ width: '320px', fontSize: 12.5, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: '#64748b' }}>Subtotal:</span>
            <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>₹{invoice.subtotal}</span>
          </div>

          {invoice.shippingAmount > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#64748b' }}>Shipping / Freight:</span>
              <span style={{ fontFamily: 'monospace' }}>₹{invoice.shippingAmount}</span>
            </div>
          )}

          {/* Conditional Taxes based on GST Mode */}
          {isGst && (invoice.cgstAmount > 0 || invoice.sgstAmount > 0 || invoice.igstAmount > 0) && (
            <>
              {invoice.cgstAmount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: 6 }}>
                  <span style={{ color: '#64748b' }}>CGST ({((settings?.defaultGstRate ?? 18) / 2).toFixed(1)}%):</span>
                  <span style={{ fontFamily: 'monospace' }}>₹{invoice.cgstAmount}</span>
                </div>
              )}

              {invoice.sgstAmount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>SGST ({((settings?.defaultGstRate ?? 18) / 2).toFixed(1)}%):</span>
                  <span style={{ fontFamily: 'monospace' }}>₹{invoice.sgstAmount}</span>
                </div>
              )}

              {invoice.igstAmount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: 6 }}>
                  <span style={{ color: '#64748b' }}>IGST ({(settings?.defaultGstRate ?? 18).toFixed(1)}%):</span>
                  <span style={{ fontFamily: 'monospace' }}>₹{invoice.igstAmount}</span>
                </div>
              )}
            </>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              borderTop: '2px solid #0f172a',
              paddingTop: 8,
              fontSize: 16,
              fontWeight: 900,
              color: '#0f172a',
            }}
          >
            <span>Grand Total:</span>
            <span style={{ color: '#e11d48' }}>₹{invoice.grandTotal}</span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#15803d', fontWeight: 600 }}>
            <span>Amount Paid:</span>
            <span style={{ fontFamily: 'monospace' }}>₹{invoice.amountPaid}</span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              borderTop: '1px solid #e2e8f0',
              paddingTop: 6,
              fontWeight: 800,
              color: invoice.balanceDue > 0 ? '#b45309' : '#15803d',
            }}
          >
            <span>Balance Due:</span>
            <span style={{ fontFamily: 'monospace' }}>₹{invoice.balanceDue}</span>
          </div>
        </div>
      </div>

      {/* SIGNATURE & LEGAL DISCLAIMER */}
      <div
        className="print-footer-grid"
        style={{
          borderTop: '1px solid #e2e8f0',
          paddingTop: 18,
          fontSize: 11,
          color: '#64748b',
          lineHeight: 1.6,
          display: 'grid',
          gridTemplateColumns: '1.4fr 1fr',
          gap: 24,
        }}
      >
        <div>
          <div style={{ fontWeight: 700, color: '#334155', marginBottom: 2 }}>Terms & Conditions:</div>
          <div>1. Goods once manufactured as per custom CAD specification cannot be returned.</div>
          <div>2. Payment is due as per agreed terms from the date of invoice.</div>
          {!isGst && (
            <div style={{ color: '#0f172a', fontWeight: 600, marginTop: 4 }}>
              * Declaration: {settings?.taxExemptionNote || 'Issued by unregistered supplier under GST Law. No tax is charged.'}
            </div>
          )}
        </div>

        <SignatureStampBlock
          config={sigConfig}
          companyName={settings?.legalName || settings?.companyName || 'LAYERS 3D'}
        />
      </div>

      {/* Print & Mobile Screen Stylesheet */}
      <style jsx global>{`
        @media screen and (max-width: 768px) {
          .print-sheet {
            padding: 18px 14px !important;
            border-radius: 14px;
            max-width: 100% !important;
            width: 100% !important;
            min-height: auto !important;
            box-sizing: border-box;
            overflow-x: hidden;
          }
          .print-toolbar {
            margin-bottom: 18px !important;
            padding-bottom: 12px !important;
          }
          .print-toolbar-actions {
            width: 100%;
          }
          .print-toolbar-actions button {
            flex: 1 1 auto;
          }
          .print-doc-header {
            flex-direction: column !important;
            gap: 14px !important;
            margin-bottom: 20px !important;
            padding-bottom: 14px;
            border-bottom: 1px solid #f1f5f9;
          }
          .print-logo-box {
            width: auto !important;
            max-width: 165px;
            height: 42px !important;
            margin-bottom: 4px !important;
          }
          .print-logo-box img {
            height: 40px !important;
          }
          .print-doc-meta {
            text-align: left !important;
            max-width: 100% !important;
            width: 100%;
          }
          .print-doc-title {
            font-size: 17px !important;
            line-height: 1.25;
          }
          .print-info-grid {
            grid-template-columns: 1fr !important;
            gap: 12px !important;
            padding: 14px !important;
            margin-bottom: 18px !important;
          }
          .print-table-wrap {
            width: 100%;
            overflow-x: auto;
            -webkit-overflow-scrolling: touch;
            margin-bottom: 18px;
          }
          .print-items-table {
            min-width: 480px;
            font-size: 11.5px !important;
            margin-bottom: 0 !important;
          }
          .print-items-table th,
          .print-items-table td {
            padding: 8px 8px !important;
          }
          .print-totals-row {
            flex-direction: column !important;
            gap: 16px !important;
            margin-bottom: 22px !important;
            align-items: stretch !important;
          }
          .print-bank-box,
          .print-totals-box {
            width: 100% !important;
            max-width: none !important;
            box-sizing: border-box;
          }
          .print-footer-grid {
            grid-template-columns: 1fr !important;
            gap: 18px !important;
          }
          .print-signature-col {
            text-align: left !important;
            align-items: flex-start !important;
          }
        }
        @media print {
          body {
            background-color: #ffffff !important;
            color: #000000 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .print-sheet {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .print-table-head-row,
          .print-table-head-row th {
            background-color: #0f172a !important;
            color: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print,
          .floating-ai-btn,
          .floating-quickadd-wrap,
          aside,
          header {
            display: none !important;
          }
          main {
            padding: 0 !important;
            margin: 0 !important;
          }
        }
      `}</style>
    </div>
  );
}
