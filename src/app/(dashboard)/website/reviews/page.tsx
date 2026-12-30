'use client';

import React, { useEffect, useState } from 'react';
import { MessageSquare, Star, Check, X, Eye, EyeOff, RefreshCw, CheckCircle2 } from 'lucide-react';
import { KPICard } from '@/components/ui/KPICard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import GlideSelect from '@/components/ui/GlideSelect';

export default function WebsiteReviewsPage() {
  const [reviews, setReviews] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [productFilter, setProductFilter] = useState('ALL');
  const [ratingFilter, setRatingFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        productId: productFilter,
        rating: ratingFilter,
        status: statusFilter,
      });
      const res = await fetch(`/api/website/reviews?${qs.toString()}`);
      if (res.ok) {
        const d = await res.json();
        setReviews(d.reviews || []);
        setProducts(d.products || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, [productFilter, ratingFilter, statusFilter]);

  const moderate = async (id: string, action: 'APPROVE' | 'REJECT' | 'PUBLISH' | 'UNPUBLISH') => {
    const res = await fetch(`/api/website/reviews/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      fetchReviews();
      showToast(`Review ${action.toLowerCase()}d.`);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {toast && (
        <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, backgroundColor: 'var(--bg-tooltip)', color: 'var(--text-tooltip)', padding: '12px 18px', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
          <CheckCircle2 size={16} color="#22c55e" /> {toast}
        </div>
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title"><MessageSquare size={24} color="var(--accent-red)" /> Customer Review Moderation</h1>
          <p className="page-subtitle">Approve, reject, publish &amp; unpublish website product reviews</p>
        </div>
        <button onClick={fetchReviews} className="btn btn-secondary btn-sm">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="kpi-grid" style={{ gap: 12, marginBottom: 0 }}>
        <KPICard label="Total Reviews" value={reviews.length} icon={MessageSquare} />
        <KPICard label="Published Live" value={reviews.filter((r) => r.isPublished).length} icon={Eye} accentColor="#059669" />
        <KPICard label="Pending Moderation" value={reviews.filter((r) => r.status === 'PENDING').length} icon={MessageSquare} accentColor="#D97706" />
        <KPICard label="Average Rating" value={reviews.length > 0 ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : '—'} icon={Star} accentColor="#DC143C" />
      </div>

      <div className="filter-bar-card">
        <div className="filter-selects-row">
          <GlideSelect
            size="sm"
            value={productFilter}
            onChange={setProductFilter}
            options={[{ value: 'ALL', label: 'All Products' }, ...products.map((p) => ({ value: p.id, label: p.name }))]}
            ariaLabel="Filter by product"
          />
          <GlideSelect
            size="sm"
            value={ratingFilter}
            onChange={setRatingFilter}
            options={[
              { value: 'ALL', label: 'All Ratings' },
              { value: '5', label: '5 Stars' },
              { value: '4', label: '4 Stars' },
              { value: '3', label: '3 Stars' },
              { value: '2', label: '2 Stars' },
              { value: '1', label: '1 Star' },
            ]}
            ariaLabel="Filter by rating"
          />
          <GlideSelect
            size="sm"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'ALL', label: 'All Statuses' },
              { value: 'PENDING', label: 'Pending' },
              { value: 'APPROVED', label: 'Approved' },
              { value: 'REJECTED', label: 'Rejected' },
            ]}
            ariaLabel="Filter by status"
          />
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Product</th>
              <th>Rating</th>
              <th>Review Content</th>
              <th>Verification</th>
              <th>Publication</th>
              <th>Date</th>
              <th>Moderation</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>Loading reviews...</td></tr>
            ) : reviews.length === 0 ? (
              <tr><td colSpan={8} style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>No reviews match these filters.</td></tr>
            ) : (
              reviews.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{r.reviewerName}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{r.customer?.email || r.source}</div>
                  </td>
                  <td>{r.product?.name}</td>
                  <td><strong>{r.rating}/5 ★</strong></td>
                  <td style={{ maxWidth: 320 }}>
                    <div style={{ fontSize: 12.5 }}>{r.comment || '—'}</div>
                    {r.feedbackType && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{r.feedbackType}</div>}
                  </td>
                  <td><StatusBadge status={r.isVerified ? 'APPROVED' : 'NEUTRAL'} label={r.isVerified ? 'Verified Buyer' : 'Unverified'} /></td>
                  <td>
                    <StatusBadge status={r.status} />{' '}
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{r.isPublished ? '• Live' : '• Hidden'}</span>
                  </td>
                  <td style={{ fontSize: 12 }}>{new Date(r.createdAt).toLocaleDateString('en-IN')}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button onClick={() => moderate(r.id, 'APPROVE')} className="btn btn-primary btn-sm" title="Approve & Publish">
                        <Check size={13} /> Approve
                      </button>
                      {r.isPublished ? (
                        <button onClick={() => moderate(r.id, 'UNPUBLISH')} className="btn btn-secondary btn-sm" title="Unpublish">
                          <EyeOff size={13} />
                        </button>
                      ) : (
                        <button onClick={() => moderate(r.id, 'PUBLISH')} className="btn btn-secondary btn-sm" title="Publish">
                          <Eye size={13} />
                        </button>
                      )}
                      <button onClick={() => moderate(r.id, 'REJECT')} className="btn btn-danger btn-sm" title="Reject">
                        <X size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
