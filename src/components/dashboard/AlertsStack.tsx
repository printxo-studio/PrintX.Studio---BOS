'use client';

import React from 'react';
import SourceStack, { Citation } from '@/components/ui/SourceStack';
import { AlertTriangle, Disc, ShieldAlert, Clock, Bell } from 'lucide-react';

export interface NotificationRecord {
  id: string;
  type: string;
  title: string;
  message: string;
  entityType?: string | null;
  entityId?: string | null;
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
    const type = (n.type || '').toUpperCase();
    const color =
      type === 'LOW_STOCK'
        ? '#D97706'
        : type === 'QC_FAILURE' || type === 'CAPA_DUE'
        ? '#DC143C'
        : type === 'ORDER_OVERDUE'
        ? '#2563EB'
        : '#171617';

    const href =
      type === 'LOW_STOCK'
        ? '/filament'
        : type === 'QC_FAILURE' || type === 'CAPA_DUE'
        ? '/quality'
        : type === 'CALIBRATION_DUE'
        ? '/calibrations'
        : type === 'ORDER_OVERDUE'
        ? '/orders'
        : type === 'PAYMENT_DUE'
        ? '/finance'
        : '/command-center';

    const icon =
      type === 'LOW_STOCK' ? (
        <Disc size={14} color="#FFFFFF" />
      ) : type === 'QC_FAILURE' ? (
        <ShieldAlert size={14} color="#FFFFFF" />
      ) : type === 'ORDER_OVERDUE' ? (
        <Clock size={14} color="#FFFFFF" />
      ) : (
        <AlertTriangle size={14} color="#FFFFFF" />
      );

    return {
      publisher: n.type.replace(/_/g, ' '),
      title: n.title,
      href,
      excerpt: n.message,
      color,
      icon,
    };
  });
}

export function AlertsStack({
  notifications,
  defaultOpen = true,
  width = '100%',
}: {
  notifications: NotificationRecord[];
  defaultOpen?: boolean;
  width?: number | string;
}) {
  const citations = mapNotificationsToCitations(notifications);

  return (
    <SourceStack
      sources={citations}
      label={notifications.length === 1 ? 'Alert' : 'Alerts'}
      defaultOpen={defaultOpen}
      showExcerpt
      newTab={false}
      width={width}
      radius={18}
    />
  );
}
