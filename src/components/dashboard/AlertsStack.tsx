'use client';

import React from 'react';
import SourceStack, { Citation } from '@/components/ui/SourceStack';
import {
  AlertTriangle,
  Disc,
  ShieldAlert,
  Clock,
  Bell,
  Wrench,
  Gauge,
  CreditCard,
  ShoppingBag,
  MessageSquareWarning,
  CheckCircle2,
} from 'lucide-react';
import { formatRelativeTime, emitDataUpdated } from '@/lib/live';

export interface NotificationRecord {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead?: boolean;
  entityType?: string | null;
  entityId?: string | null;
  createdAt?: string | Date;
}

export function getNotificationHref(n: NotificationRecord): string {
  const type = (n.type || '').toUpperCase();
  const entityType = (n.entityType || '').toLowerCase();

  if (entityType === 'order' && n.entityId) return `/orders/${n.entityId}`;
  if (entityType === 'invoice' && n.entityId) return `/finance`;
  if (entityType === 'inventoryitem') return '/inventory';
  if (entityType === 'filamentspool') return '/filament';
  if (entityType === 'printer') return '/printers';
  if (entityType === 'calibration') return '/calibrations';
  if (entityType === 'task') return '/tasks';
  if (entityType === 'capa' || entityType === 'qualityinspection' || entityType === 'complaint') return '/quality';

  switch (type) {
    case 'LOW_STOCK':
      return '/filament';
    case 'QC_FAILURE':
    case 'CAPA_DUE':
    case 'CUSTOMER_COMPLAINT':
      return '/quality';
    case 'CALIBRATION_DUE':
      return '/calibrations';
    case 'ORDER_OVERDUE':
    case 'NEW_ORDER':
      return '/orders';
    case 'PAYMENT_DUE':
    case 'PAYMENT_RECEIVED':
      return '/finance';
    case 'MACHINE_ALERT':
      return '/printers';
    case 'TASK_OVERDUE':
      return '/tasks';
    default:
      return '/command-center';
  }
}

export function getNotificationVisual(typeRaw: string): { color: string; icon: React.ReactNode } {
  const type = (typeRaw || '').toUpperCase();
  switch (type) {
    case 'LOW_STOCK':
      return { color: '#D97706', icon: <Disc size={14} color="#FFFFFF" /> };
    case 'QC_FAILURE':
    case 'CAPA_DUE':
      return { color: '#DC143C', icon: <ShieldAlert size={14} color="#FFFFFF" /> };
    case 'CUSTOMER_COMPLAINT':
      return { color: '#E11D48', icon: <MessageSquareWarning size={14} color="#FFFFFF" /> };
    case 'ORDER_OVERDUE':
    case 'TASK_OVERDUE':
      return { color: '#2563EB', icon: <Clock size={14} color="#FFFFFF" /> };
    case 'NEW_ORDER':
      return { color: '#7C3AED', icon: <ShoppingBag size={14} color="#FFFFFF" /> };
    case 'PAYMENT_DUE':
      return { color: '#EA580C', icon: <CreditCard size={14} color="#FFFFFF" /> };
    case 'PAYMENT_RECEIVED':
      return { color: '#059669', icon: <CheckCircle2 size={14} color="#FFFFFF" /> };
    case 'MACHINE_ALERT':
      return { color: '#DC2626', icon: <Wrench size={14} color="#FFFFFF" /> };
    case 'CALIBRATION_DUE':
      return { color: '#0284C7', icon: <Gauge size={14} color="#FFFFFF" /> };
    default:
      return { color: '#171617', icon: <AlertTriangle size={14} color="#FFFFFF" /> };
  }
}

export function mapNotificationsToCitations(notifications: NotificationRecord[]): Citation[] {
  if (!notifications || notifications.length === 0) {
    return [
      {
        publisher: 'System Nominal',
        title: 'All farm & operational checks within tolerances',
        href: '/command-center',
        excerpt: 'No unread alerts or low-stock warnings active right now.',
        color: '#059669',
        icon: <Bell size={14} color="#FFFFFF" />,
      },
    ];
  }

  return notifications.map((n) => {
    const { color, icon } = getNotificationVisual(n.type);
    return {
      id: n.id,
      publisher: (n.type || 'ALERT').replace(/_/g, ' '),
      title: n.title,
      href: getNotificationHref(n),
      excerpt: n.message,
      meta: n.createdAt ? formatRelativeTime(n.createdAt) : undefined,
      isRead: Boolean(n.isRead),
      color,
      icon,
    };
  });
}

export function AlertsStack({
  notifications,
  defaultOpen = true,
  width = '100%',
  collapseOnOutsideClick = false,
  onMarkRead,
}: {
  notifications: NotificationRecord[];
  defaultOpen?: boolean;
  width?: number | string;
  collapseOnOutsideClick?: boolean;
  onMarkRead?: (id: string) => void;
}) {
  const citations = mapNotificationsToCitations(notifications);

  const handleSourceClick = async (source: Citation) => {
    if (!source.id || source.isRead) return;
    if (onMarkRead) {
      onMarkRead(source.id);
      return;
    }
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: source.id, isRead: true }),
      });
      if (res.ok) {
        emitDataUpdated('notifications');
      }
    } catch {}
  };

  return (
    <SourceStack
      sources={citations}
      label={notifications.length === 1 ? 'Alert' : 'Alerts'}
      defaultOpen={defaultOpen}
      collapseOnOutsideClick={collapseOnOutsideClick}
      onSourceClick={handleSourceClick}
      showExcerpt
      newTab={false}
      width={width}
      radius={18}
    />
  );
}
