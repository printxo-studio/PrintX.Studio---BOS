'use client';

import React, { useEffect, useState } from 'react';
import { Megaphone, Plus, Trash2, CheckCircle2, RefreshCw, Tag, Mail, Globe, BellRing } from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Modal } from '@/components/ui/Modal';
import { formatCurrency } from '@/lib/calculations';

export default function WebsiteStorefrontPage() {
  const [coupons, setCoupons] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [enquiries, setEnquiries] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [config, setConfig] = useState<any>({
    whatsappUrl: '',
    instagramUrl: '',
    facebookUrl: '',
    amazonUrl: '',
    freeShippingThreshold: 1499,
    standardShippingFee: 149,
    priorityShippingExtra: 200,
    seoDefaultTitle: '',
    seoDefaultDescription: '',
    announcementText: '',
    footerTagline: 'Bespoke 3D printed products, functional engineering components, and rapid on-demand additive manufacturing.',
    footerAddress: 'Coimbatore North, Coimbatore, Tamilnadu - 641027',
    footerEmail: 'printxo.studio@gmail.com',
    footerPhone: '+91 87784 41324',
    footerLegalNote: 'Stripe, UPI & Cards accepted • Made in India',
    footerCopyrightName: 'Layers 3D',
  });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const [couponModal, setCouponModal] = useState(false);
  const [couponForm, setCouponForm] = useState({ code: '', type: 'PERCENTAGE', value: 10, minOrderValue: 500, maxDiscount: '', usageLimit: '', isActive: true });

  const [bannerModal, setBannerModal] = useState(false);
  const [bannerForm, setBannerForm] = useState({ id: '', title: '', subtitle: '', badgeText: '', ctaText: '', ctaHref: '/custom-print', placement: 'PROMO', displayOrder: 1, isActive: true });

  const [alertModal, setAlertModal] = useState(false);
  const [alertForm, setAlertForm] = useState({
    id: '',
    title: '',
    message: '',
    type: 'OFFER',
    badgeText: 'Offer',
    couponCode: '',
    ctaHref: '/products',
    isActive: true,
    createdAt: '',
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/website/storefront');
      if (res.ok) {
        const d = await res.json();
        setCoupons(d.coupons || []);
        setBanners(d.banners || []);
        setEnquiries(d.enquiries || []);
        setAlerts(d.alerts || []);
        if (d.config) setConfig(d.config);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/website/storefront', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'SAVE_CONFIG', config }),
    });
    if (res.ok) showToast('Storefront settings saved & synced.');
  };

  const saveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/website/storefront', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'UPSERT_COUPON', ...couponForm }),
    });
    if (res.ok) {
      setCouponModal(false);
      fetchData();
      showToast(`Coupon ${couponForm.code.toUpperCase()} saved.`);
    }
  };

  const deleteCoupon = async (id: string) => {
    await fetch('/api/website/storefront', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'DELETE_COUPON', id }),
    });
    fetchData();
  };

  const saveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/website/storefront', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'UPSERT_BANNER', ...bannerForm }),
    });
    if (res.ok) {
      setBannerModal(false);
      fetchData();
      showToast('Banner saved.');
    }
  };

  const updateEnquiryStatus = async (id: string, status: string) => {
    await fetch('/api/website/storefront', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'UPDATE_ENQUIRY', id, status }),
    });
    fetchData();
    showToast('Enquiry updated.');
  };

  const saveAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/website/storefront', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'UPSERT_ALERT', ...alertForm }),
    });
    if (res.ok) {
      setAlertModal(false);
      fetchData();
      showToast('Live alert / offer published to Website!');
    }
  };

  const toggleAlert = async (a: any) => {
    const res = await fetch('/api/website/storefront', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'TOGGLE_ALERT', id: a.id, isActive: !a.isActive }),
    });
    if (res.ok) {
      fetchData();
      showToast(!a.isActive ? 'Alert activated live on Website.' : 'Alert paused.');
    }
  };

  const deleteAlert = async (id: string) => {
    const res = await fetch('/api/website/storefront', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'DELETE_ALERT', id }),
    });
    if (res.ok) {
      fetchData();
      showToast('Alert removed.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {toast && (
        <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, backgroundColor: 'var(--bg-tooltip)', color: 'var(--text-tooltip)', padding: '12px 18px', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
          <CheckCircle2 size={16} color="#22c55e" /> {toast}
        </div>
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title"><Megaphone size={24} color="var(--accent-red)" /> Storefront, Coupons, Banners &amp; Enquiries</h1>
          <p className="page-subtitle">Manage promotional codes, homepage banners, social links, shipping rules, SEO &amp; customer enquiries</p>
        </div>
        <button onClick={fetchData} className="btn btn-secondary btn-sm">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {/* Social, Shipping & SEO Configuration */}
      <form onSubmit={saveConfig} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="card-header">
          <h3 className="card-title"><Globe size={16} /> Storefront Social Links, Shipping &amp; SEO</h3>
          <button type="submit" className="btn btn-primary btn-sm">Save Configuration</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">WhatsApp URL</label>
            <input className="form-control" placeholder="https://wa.me/91..." value={config.whatsappUrl || ''} onChange={(e) => setConfig({ ...config, whatsappUrl: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Instagram URL</label>
            <input className="form-control" placeholder="https://instagram.com/..." value={config.instagramUrl || ''} onChange={(e) => setConfig({ ...config, instagramUrl: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Facebook URL</label>
            <input className="form-control" placeholder="https://facebook.com/..." value={config.facebookUrl || ''} onChange={(e) => setConfig({ ...config, facebookUrl: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Amazon Store URL</label>
            <input className="form-control" placeholder="https://amazon.in/shops/..." value={config.amazonUrl || ''} onChange={(e) => setConfig({ ...config, amazonUrl: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Free Shipping Threshold (₹)</label>
            <input className="form-control" type="number" value={config.freeShippingThreshold} onChange={(e) => setConfig({ ...config, freeShippingThreshold: Number(e.target.value) })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Standard Shipping Fee (₹)</label>
            <input className="form-control" type="number" value={config.standardShippingFee} onChange={(e) => setConfig({ ...config, standardShippingFee: Number(e.target.value) })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Priority Shipping Extra (₹)</label>
            <input className="form-control" type="number" value={config.priorityShippingExtra} onChange={(e) => setConfig({ ...config, priorityShippingExtra: Number(e.target.value) })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Default SEO Title</label>
            <input className="form-control" value={config.seoDefaultTitle || ''} onChange={(e) => setConfig({ ...config, seoDefaultTitle: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Default SEO Description</label>
            <input className="form-control" value={config.seoDefaultDescription || ''} onChange={(e) => setConfig({ ...config, seoDefaultDescription: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Footer Brand Tagline</label>
            <input className="form-control" value={config.footerTagline || ''} onChange={(e) => setConfig({ ...config, footerTagline: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Footer Studio Address</label>
            <input className="form-control" value={config.footerAddress || ''} onChange={(e) => setConfig({ ...config, footerAddress: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Footer Contact Email</label>
            <input className="form-control" value={config.footerEmail || ''} onChange={(e) => setConfig({ ...config, footerEmail: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Footer Contact Phone</label>
            <input className="form-control" value={config.footerPhone || ''} onChange={(e) => setConfig({ ...config, footerPhone: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Footer Payment / Origin Note</label>
            <input className="form-control" value={config.footerLegalNote || ''} onChange={(e) => setConfig({ ...config, footerLegalNote: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Footer Copyright Brand Name</label>
            <input className="form-control" value={config.footerCopyrightName || 'Layers 3D'} onChange={(e) => setConfig({ ...config, footerCopyrightName: e.target.value })} />
          </div>
        </div>
      </form>

      {/* Live Alerts & Real-Time Website Offers */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title"><BellRing size={16} color="var(--accent-red)" /> Real-Time Website Alerts &amp; Offers ({alerts.length})</h3>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Published alerts push live to Website visitors in real time (bell feed, pop-up toast &amp; browser notification)</span>
          </div>
          <button
            onClick={() => {
              setAlertForm({
                id: '',
                title: '',
                message: '',
                type: 'OFFER',
                badgeText: 'Offer',
                couponCode: '',
                ctaHref: '/products',
                isActive: true,
                createdAt: '',
              });
              setAlertModal(true);
            }}
            className="btn btn-primary btn-sm"
          >
            <Plus size={14} /> New Alert / Offer
          </button>
        </div>
        {alerts.length === 0 ? (
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            No custom live alerts yet. Active coupons &amp; sale items still sync automatically.
          </p>
        ) : (
          <div className="table-container" style={{ boxShadow: 'none' }}>
            <table className="data-table">
              <thead><tr><th>Alert / Offer</th><th>Type</th><th>Promo Code</th><th>Target</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {alerts.map((al) => (
                  <tr key={al.id}>
                    <td>
                      <strong>{al.title}</strong>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{al.message}</div>
                    </td>
                    <td><StatusBadge status={al.type === 'ALERT' ? 'WARNING' : 'INFO'} label={al.type} /></td>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--accent-red)' }}>{al.couponCode || '—'}</td>
                    <td style={{ fontSize: 12 }}>{al.ctaHref || '/products'}</td>
                    <td><StatusBadge status={al.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button onClick={() => toggleAlert(al)} className="btn btn-secondary btn-sm">
                          {al.isActive ? 'Pause' : 'Publish'}
                        </button>
                        <button
                          onClick={() => {
                            setAlertForm({
                              id: al.id,
                              title: al.title || '',
                              message: al.message || '',
                              type: al.type || 'OFFER',
                              badgeText: al.badgeText || 'Offer',
                              couponCode: al.couponCode || '',
                              ctaHref: al.ctaHref || '/products',
                              isActive: Boolean(al.isActive),
                              createdAt: al.createdAt || '',
                            });
                            setAlertModal(true);
                          }}
                          className="btn btn-secondary btn-sm"
                        >
                          Edit
                        </button>
                        <button onClick={() => deleteAlert(al.id)} className="btn btn-danger btn-sm">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Coupons */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title"><Tag size={16} /> Discounts &amp; Coupons ({coupons.length})</h3>
          <button onClick={() => { setCouponForm({ code: '', type: 'PERCENTAGE', value: 10, minOrderValue: 500, maxDiscount: '', usageLimit: '', isActive: true }); setCouponModal(true); }} className="btn btn-primary btn-sm">
            <Plus size={14} /> Add Coupon
          </button>
        </div>
        <div className="table-container" style={{ boxShadow: 'none' }}>
          <table className="data-table">
            <thead><tr><th>Code</th><th>Type &amp; Value</th><th>Min Order</th><th>Used</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {coupons.map((c) => (
                <tr key={c.id}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--accent-red)' }}>{c.code}</td>
                  <td>{c.type === 'PERCENTAGE' ? `${c.value}% off` : `${formatCurrency(c.value)} off`}</td>
                  <td>{formatCurrency(c.minOrderValue || 0)}</td>
                  <td>{c.timesUsed}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</td>
                  <td><StatusBadge status={c.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
                  <td><button onClick={() => deleteCoupon(c.id)} className="btn btn-danger btn-sm"><Trash2 size={13} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Banners */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Homepage Banners &amp; Promo Sections ({banners.length})</h3>
          <button onClick={() => { setBannerForm({ id: '', title: '', subtitle: '', badgeText: '', ctaText: 'Start custom print', ctaHref: '/custom-print', placement: 'PROMO', displayOrder: banners.length + 1, isActive: true }); setBannerModal(true); }} className="btn btn-secondary btn-sm">
            <Plus size={14} /> Add Banner
          </button>
        </div>
        {banners.length === 0 ? (
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No custom banners created — default homepage promo banner is active.</p>
        ) : (
          <div className="table-container" style={{ boxShadow: 'none' }}>
            <table className="data-table">
              <thead><tr><th>Title</th><th>Placement</th><th>CTA</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {banners.map((b) => (
                  <tr key={b.id}>
                    <td><strong>{b.title}</strong><div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{b.subtitle}</div></td>
                    <td>{b.placement}</td>
                    <td>{b.ctaText} ({b.ctaHref})</td>
                    <td><StatusBadge status={b.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
                    <td>
                      <button onClick={() => { setBannerForm({ ...b, id: b.id, subtitle: b.subtitle || '', badgeText: b.badgeText || '', ctaText: b.ctaText || '', ctaHref: b.ctaHref || '' }); setBannerModal(true); }} className="btn btn-secondary btn-sm">Edit</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Customer Enquiries */}
      <div className="card">
        <div className="card-header"><h3 className="card-title"><Mail size={16} /> Customer Enquiries ({enquiries.length})</h3></div>
        {enquiries.length === 0 ? (
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No customer enquiries submitted yet.</p>
        ) : (
          <div className="table-container" style={{ boxShadow: 'none' }}>
            <table className="data-table">
              <thead><tr><th>Name &amp; Email</th><th>Subject &amp; Message</th><th>Status</th><th>Date</th><th>Action</th></tr></thead>
              <tbody>
                {enquiries.map((eq) => (
                  <tr key={eq.id}>
                    <td><strong>{eq.name}</strong><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{eq.email}</div></td>
                    <td><strong>{eq.subject || 'Enquiry'}</strong><div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{eq.message}</div></td>
                    <td><StatusBadge status={eq.status} /></td>
                    <td style={{ fontSize: 12 }}>{new Date(eq.createdAt).toLocaleDateString('en-IN')}</td>
                    <td>
                      <select className="form-control" style={{ padding: '4px 8px', fontSize: 12 }} value={eq.status} onChange={(e) => updateEnquiryStatus(eq.id, e.target.value)}>
                        <option value="NEW">NEW</option>
                        <option value="IN_PROGRESS">IN_PROGRESS</option>
                        <option value="RESOLVED">RESOLVED</option>
                        <option value="ARCHIVED">ARCHIVED</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal isOpen={couponModal} onClose={() => setCouponModal(false)} title="Save Coupon">
        <form onSubmit={saveCoupon} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <input className="form-control" required placeholder="Code (e.g. SAVE15)" value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value })} />
            <select className="form-control" value={couponForm.type} onChange={(e) => setCouponForm({ ...couponForm, type: e.target.value })}>
              <option value="PERCENTAGE">PERCENTAGE</option>
              <option value="FIXED_AMOUNT">FIXED_AMOUNT</option>
            </select>
            <input className="form-control" type="number" required placeholder="Value" value={couponForm.value} onChange={(e) => setCouponForm({ ...couponForm, value: Number(e.target.value) })} />
            <input className="form-control" type="number" placeholder="Min Order Value" value={couponForm.minOrderValue} onChange={(e) => setCouponForm({ ...couponForm, minOrderValue: Number(e.target.value) })} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" onClick={() => setCouponModal(false)} className="btn btn-secondary">Cancel</button>
            <button type="submit" className="btn btn-primary">Save Coupon</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={bannerModal} onClose={() => setBannerModal(false)} title="Save Storefront Banner">
        <form onSubmit={saveBanner} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input className="form-control" required placeholder="Headline" value={bannerForm.title} onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })} />
          <input className="form-control" placeholder="Subtitle" value={bannerForm.subtitle} onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <input className="form-control" placeholder="Badge text" value={bannerForm.badgeText} onChange={(e) => setBannerForm({ ...bannerForm, badgeText: e.target.value })} />
            <input className="form-control" placeholder="CTA label" value={bannerForm.ctaText} onChange={(e) => setBannerForm({ ...bannerForm, ctaText: e.target.value })} />
            <input className="form-control" placeholder="CTA link (/custom-print)" value={bannerForm.ctaHref} onChange={(e) => setBannerForm({ ...bannerForm, ctaHref: e.target.value })} />
            <select className="form-control" value={bannerForm.placement} onChange={(e) => setBannerForm({ ...bannerForm, placement: e.target.value })}>
              <option value="PROMO">PROMO</option>
              <option value="HERO">HERO</option>
              <option value="COLLECTION">COLLECTION</option>
            </select>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" onClick={() => setBannerModal(false)} className="btn btn-secondary">Cancel</button>
            <button type="submit" className="btn btn-primary">Save Banner</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={alertModal} onClose={() => setAlertModal(false)} title="Broadcast Live Website Alert / Offer">
        <form onSubmit={saveAlert} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Headline *</label>
            <input className="form-control" required placeholder="e.g. Weekend Flash Sale — 15% Off Engineering Prints" value={alertForm.title} onChange={(e) => setAlertForm({ ...alertForm, title: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Message Details</label>
            <textarea className="form-control" rows={2} placeholder="Use code FLASH15 before midnight..." value={alertForm.message} onChange={(e) => setAlertForm({ ...alertForm, message: e.target.value })} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Category</label>
              <select className="form-control" value={alertForm.type} onChange={(e) => setAlertForm({ ...alertForm, type: e.target.value })}>
                <option value="OFFER">Special Offer</option>
                <option value="FLASH_SALE">Flash Sale</option>
                <option value="COUPON">Promo Coupon</option>
                <option value="ALERT">Studio Alert</option>
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Badge Label</label>
              <input className="form-control" placeholder="Offer / Flash / Alert" value={alertForm.badgeText} onChange={(e) => setAlertForm({ ...alertForm, badgeText: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Coupon Code (optional)</label>
              <input className="form-control" placeholder="WELCOME10" value={alertForm.couponCode} onChange={(e) => setAlertForm({ ...alertForm, couponCode: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Destination Link</label>
              <input className="form-control" placeholder="/products or /custom-print" value={alertForm.ctaHref} onChange={(e) => setAlertForm({ ...alertForm, ctaHref: e.target.value })} />
            </div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
            <input type="checkbox" checked={alertForm.isActive} onChange={(e) => setAlertForm({ ...alertForm, isActive: e.target.checked })} />
            Active immediately on Customer Website
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" onClick={() => setAlertModal(false)} className="btn btn-secondary">Cancel</button>
            <button type="submit" className="btn btn-primary">Save &amp; Push Live</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
