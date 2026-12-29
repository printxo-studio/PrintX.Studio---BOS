'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  X,
  Users,
  UserCheck,
  FileText,
  ShoppingBag,
  Box,
  Cpu,
  Disc,
  ShieldCheck,
  AlertCircle,
  FlaskConical,
  Receipt,
  CreditCard,
  DollarSign,
  CheckSquare,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import PinCluster, { ClusterPin } from '@/components/ui/PinCluster';
import { emitDataUpdated } from '@/lib/live';

interface QuickAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialType?: string | null;
}

const INITIAL_LEAD = { name: '', company: '', phone: '', email: '', requirement: '', budget: '' };
const INITIAL_CUSTOMER = { name: '', company: '', phone: '', email: '', gstin: '', city: '' };
const INITIAL_EXPENSE = { category: 'FILAMENT', amount: '', description: '', paymentMethod: 'UPI' };

export function QuickAddModal({ isOpen, onClose, initialType = null }: QuickAddModalProps) {
  const router = useRouter();
  const [selectedType, setSelectedType] = useState<string | null>(initialType);
  const [isMobile, setIsMobile] = useState(false);

  // Form states for quick entity adds
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [leadForm, setLeadForm] = useState(INITIAL_LEAD);
  const [customerForm, setCustomerForm] = useState(INITIAL_CUSTOMER);
  const [expenseForm, setExpenseForm] = useState(INITIAL_EXPENSE);

  const resetForms = () => {
    setLeadForm(INITIAL_LEAD);
    setCustomerForm(INITIAL_CUSTOMER);
    setExpenseForm(INITIAL_EXPENSE);
    setErrorMsg(null);
  };

  useEffect(() => {
    if (isOpen) {
      setSelectedType(initialType || null);
      setErrorMsg(null);
    } else {
      resetForms();
    }
  }, [isOpen, initialType]);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth <= 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const QUICK_TYPES = [
    { id: 'lead', title: 'New CRM Lead', icon: Users, desc: 'Capture customer requirement & budget', color: '#3b82f6' },
    { id: 'customer', title: 'New Customer', icon: UserCheck, desc: 'Add B2B / client record with GSTIN', color: '#10b981' },
    { id: 'quote', title: 'New Quotation', icon: FileText, desc: 'Calculate pricing & build quote PDF', color: '#f59e0b', directLink: '/quotes/new' },
    { id: 'order', title: 'New Order', icon: ShoppingBag, desc: 'Book direct manufacturing order', color: '#8b5cf6', directLink: '/orders/new' },
    { id: 'printjob', title: 'New Print Job', icon: Cpu, desc: 'Queue slicer job to farm printer', color: '#DC143C', directLink: '/production/new-job' },
    { id: 'spool', title: 'Add Filament Spool', icon: Disc, desc: 'Record new spool batch & dry status', color: '#ec4899', directLink: '/filament' },
    { id: 'qc', title: 'Record QC Inspection', icon: ShieldCheck, desc: 'Dimension, finish & defect log', color: '#14b8a6', directLink: '/quality' },
    { id: 'complaint', title: 'Log Complaint / CAPA', icon: AlertCircle, desc: 'Customer issue & 5-Why root cause', color: '#ef4444', directLink: '/quality' },
    { id: 'rnd', title: 'New R&D Experiment', icon: FlaskConical, desc: 'Test new profiles or resin/filaments', color: '#a855f7', directLink: '/rnd' },
    { id: 'expense', title: 'Record Expense', icon: DollarSign, desc: 'Log material, power, or maintenance costs', color: '#eab308' },
    { id: 'task', title: 'New Task', icon: CheckSquare, desc: 'Assign farm task with due date', color: '#06b6d4', directLink: '/tasks' },
  ];

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/crm/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(leadForm),
      });
      if (res.ok) {
        emitDataUpdated('crm');
        resetForms();
        onClose();
        router.push('/crm');
        router.refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err?.error || 'Failed to create lead.');
      }
    } catch {
      setErrorMsg('Network error creating lead.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/crm/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(customerForm),
      });
      if (res.ok) {
        emitDataUpdated('customers');
        resetForms();
        onClose();
        router.push('/customers');
        router.refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err?.error || 'Failed to save customer.');
      }
    } catch {
      setErrorMsg('Network error saving customer.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/finance/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(expenseForm),
      });
      if (res.ok) {
        emitDataUpdated('finance');
        resetForms();
        onClose();
        router.push('/finance');
        router.refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err?.error || 'Failed to record expense.');
      }
    } catch {
      setErrorMsg('Network error recording expense.');
    } finally {
      setLoading(false);
    }
  };

  const triggerQuickAction = (typeId: string) => {
    const found = QUICK_TYPES.find((t) => t.id === typeId);
    if (!found) return;
    setErrorMsg(null);
    if (found.directLink) {
      onClose();
      router.push(found.directLink);
    } else {
      setSelectedType(found.id);
    }
  };

  const clusterPins: ClusterPin[] = QUICK_TYPES.map((t) => {
    const Icon = t.icon;
    return {
      id: t.id,
      title: t.title,
      detail: t.desc,
      color: t.color,
      icon: <Icon size={17} strokeWidth={2.2} />,
    };
  });

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        setSelectedType(null);
        resetForms();
        onClose();
      }}
      title={
        selectedType === 'lead'
          ? 'Quick Add: CRM Lead'
          : selectedType === 'customer'
          ? 'Quick Add: Customer Master'
          : selectedType === 'expense'
          ? 'Quick Add: Business Expense'
          : 'Quick Add / Action'
      }
      maxWidth={selectedType ? '520px' : isMobile ? '390px' : '680px'}
    >
      {errorMsg && (
        <div
          style={{
            marginBottom: 12,
            padding: '10px 12px',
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
      {!selectedType ? (
        isMobile ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <PinCluster
              pins={clusterPins}
              defaultOpen={true}
              defaultValue={QUICK_TYPES[0].id}
              radius={78}
              pinSize={40}
              moreLabel="More"
              ariaLabel="Mobile Quick Add Actions"
              onConfirmAction={triggerQuickAction}
            />
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', textAlign: 'center' }}>
              Tap a radial pin to preview &bull; Tap again or tap the bottom card to open
            </div>
          </div>
        ) : (
        <div className="mobile-2col-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
          {QUICK_TYPES.map((type) => {
            const Icon = type.icon;
            return (
              <div
                key={type.id}
                onClick={() => triggerQuickAction(type.id)}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: '14px 16px',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  transition: 'all var(--transition-fast)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = type.color;
                  e.currentTarget.style.transform = 'translateY(-2px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'var(--border-subtle)';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Icon size={18} color={type.color} />
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{type.title}</span>
                </div>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.4 }}>{type.desc}</span>
              </div>
            );
          })}
        </div>
        )
      ) : selectedType === 'lead' ? (
        <form onSubmit={handleCreateLead}>
          <div className="form-group">
            <label className="form-label">Client Name *</label>
            <input
              type="text"
              required
              className="form-control"
              value={leadForm.name}
              onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })}
              placeholder="e.g. Ramesh K"
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Company</label>
              <input
                type="text"
                className="form-control"
                value={leadForm.company}
                onChange={(e) => setLeadForm({ ...leadForm, company: e.target.value })}
                placeholder="e.g. AutoFab Tech"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input
                type="text"
                className="form-control"
                value={leadForm.phone}
                onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })}
                placeholder="+91..."
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input
              type="email"
              className="form-control"
              value={leadForm.email}
              onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })}
              placeholder="client@company.com"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Requirement Summary</label>
            <textarea
              className="form-control"
              rows={3}
              value={leadForm.requirement}
              onChange={(e) => setLeadForm({ ...leadForm, requirement: e.target.value })}
              placeholder="Material, quantity, CAD availability, tolerances..."
            />
          </div>
          <div className="form-group">
            <label className="form-label">Estimated Budget (₹)</label>
            <input
              type="number"
              className="form-control"
              value={leadForm.budget}
              onChange={(e) => setLeadForm({ ...leadForm, budget: e.target.value })}
              placeholder="e.g. 25000"
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setSelectedType(null)}>
              Back
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Creating...' : 'Create Lead'}
            </button>
          </div>
        </form>
      ) : selectedType === 'customer' ? (
        <form onSubmit={handleCreateCustomer}>
          <div className="form-group">
            <label className="form-label">Customer / Business Name *</label>
            <input
              type="text"
              required
              className="form-control"
              value={customerForm.name}
              onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })}
              placeholder="e.g. Rahul Mehta"
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Company Name</label>
              <input
                type="text"
                className="form-control"
                value={customerForm.company}
                onChange={(e) => setCustomerForm({ ...customerForm, company: e.target.value })}
                placeholder="Studio K Designs"
              />
            </div>
            <div className="form-group">
              <label className="form-label">GSTIN</label>
              <input
                type="text"
                className="form-control"
                value={customerForm.gstin}
                onChange={(e) => setCustomerForm({ ...customerForm, gstin: e.target.value })}
                placeholder="29ABCDE1234F1Z5"
              />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Phone</label>
              <input
                type="text"
                className="form-control"
                value={customerForm.phone}
                onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })}
                placeholder="+91..."
              />
            </div>
            <div className="form-group">
              <label className="form-label">City</label>
              <input
                type="text"
                className="form-control"
                value={customerForm.city}
                onChange={(e) => setCustomerForm({ ...customerForm, city: e.target.value })}
                placeholder="Bangalore"
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input
              type="email"
              className="form-control"
              value={customerForm.email}
              onChange={(e) => setCustomerForm({ ...customerForm, email: e.target.value })}
              placeholder="info@client.com"
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setSelectedType(null)}>
              Back
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Creating...' : 'Save Customer'}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleCreateExpense}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Category *</label>
              <select
                className="form-control"
                value={expenseForm.category}
                onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
              >
                <option value="FILAMENT">Filament & Materials</option>
                <option value="MACHINE">Machine Parts & Upgrades</option>
                <option value="ELECTRICITY">Electricity & Utilities</option>
                <option value="MAINTENANCE">Maintenance & Repairs</option>
                <option value="PACKAGING">Packaging Materials</option>
                <option value="SHIPPING">Shipping & Couriers</option>
                <option value="MARKETING">Marketing & Ads</option>
                <option value="OTHER">Other Operational Expense</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Amount (₹) *</label>
              <input
                type="number"
                required
                className="form-control"
                value={expenseForm.amount}
                onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                placeholder="e.g. 1800"
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Description *</label>
            <input
              type="text"
              required
              className="form-control"
              value={expenseForm.description}
              onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
              placeholder="e.g. 1kg Polymaker Black PLA Spool"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Payment Method</label>
            <select
              className="form-control"
              value={expenseForm.paymentMethod}
              onChange={(e) => setExpenseForm({ ...expenseForm, paymentMethod: e.target.value })}
            >
              <option value="UPI">UPI (GPay / PhonePe)</option>
              <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
              <option value="CARD">Credit / Debit Card</option>
              <option value="CASH">Cash</option>
            </select>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setSelectedType(null)}>
              Back
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Saving...' : 'Record Expense'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
