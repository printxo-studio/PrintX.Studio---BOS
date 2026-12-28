import React from 'react';
import { LucideIcon } from 'lucide-react';

interface KPICardProps {
  label: string;
  value: string | number;
  subtext?: string;
  change?: {
    value: number | string;
    isPositive?: boolean;
  };
  icon?: LucideIcon;
  accentColor?: string;
}

export function KPICard({ label, value, subtext, change, icon: Icon, accentColor }: KPICardProps) {
  const iconColor = accentColor || 'var(--text-secondary)';

  return (
    <div className="kpi-card">
      <div className="kpi-header">
        <span className="kpi-label">{label}</span>
        {Icon && (
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 'var(--radius-full)',
              backgroundColor: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-subtle)',
              boxShadow: 'var(--shadow-sm)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Icon size={16} color={iconColor} />
          </div>
        )}
      </div>
      <div className="kpi-value">{value}</div>
      {(subtext || change) && (
        <div className="kpi-footer">
          {change && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                padding: '3px 9px',
                borderRadius: 'var(--radius-full)',
                fontSize: 11,
                fontWeight: 700,
                backgroundColor: change.isPositive ? 'var(--status-success-bg)' : 'var(--status-danger-bg)',
                color: change.isPositive ? 'var(--status-success)' : 'var(--status-danger)',
              }}
            >
              {change.isPositive ? '↑' : '↓'} {change.value}
            </span>
          )}
          {subtext && <span style={{ color: 'var(--text-muted)' }}>{subtext}</span>}
        </div>
      )}
    </div>
  );
}
