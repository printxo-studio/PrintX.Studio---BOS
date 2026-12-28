'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Folder, { FolderEntry } from './Folder';
import { useTheme } from '@/components/layout/ThemeProvider';

export interface FolderCardDetail {
  label: string;
  value: string;
}

export interface FolderCardAction {
  label: string;
  variant?: 'primary' | 'secondary' | 'danger';
  onClick: () => void;
}

export interface FolderCardRecord {
  id: string;
  code: string;
  title: string;
  subtitle?: string;
  badge?: string;
  secondaryBadge?: string;
  metricPrimary?: string;
  metricSecondary?: string;
  accent?: string;
  details?: FolderCardDetail[];
  progress?: {
    percent: number;
    color?: string;
    label?: string;
  };
  actions?: FolderCardAction[];
  onOpen?: () => void;
}

export interface FolderGroup {
  id: string;
  label: string;
  color?: string;
  records: FolderCardRecord[];
}

interface FolderDeckProps {
  groups: FolderGroup[];
  folderSize?: number;
  variant?: 'solid' | 'glass' | 'matte';
  emptyMessage?: string;
}

const SHEETS_PER_FOLDER = 6;

export function FolderDeck({
  groups,
  folderSize = 1.18,
  variant = 'solid',
  emptyMessage = 'No records available for folder view',
}: FolderDeckProps) {
  const { theme } = useTheme();
  const [groupPages, setGroupPages] = useState<Record<string, number>>({});
  const nonEmptyGroups = groups.filter((g) => g.records.length > 0);

  if (nonEmptyGroups.length === 0) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '44px 20px', color: 'var(--text-muted)' }}>
        {emptyMessage}
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(auto-fill, minmax(${Math.round(330 * Math.max(1, folderSize * 0.94))}px, 1fr))`,
        gap: 24,
      }}
    >
      {nonEmptyGroups.map((grp) => {
        const totalPages = Math.max(1, Math.ceil(grp.records.length / SHEETS_PER_FOLDER));
        const currentPage = Math.min(groupPages[grp.id] || 0, totalPages - 1);
        const startIdx = currentPage * SHEETS_PER_FOLDER;
        const pageRecords = grp.records.slice(startIdx, startIdx + SHEETS_PER_FOLDER);

        const folderEntries: FolderEntry[] = pageRecords.map((rec) => ({
          title: rec.title,
          content: (
            <div
              style={{
                height: '100%',
                padding: '10px 11px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 5,
                backgroundColor: theme === 'dark' ? '#1E1E24' : '#FFFFFF',
                color: theme === 'dark' ? '#F5F5F5' : '#171617',
                border: theme === 'dark' ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(23,22,23,0.09)',
                borderRadius: 8,
                boxSizing: 'border-box',
                overflow: 'hidden',
                WebkitFontSmoothing: 'antialiased',
              }}
            >
              {/* Top ID + Status Badges */}
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4, marginBottom: 3 }}>
                  <span
                    style={{
                      fontSize: 8.5,
                      fontWeight: 800,
                      fontFamily: 'monospace',
                      color: rec.accent || '#DC143C',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {rec.code}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 3, flexShrink: 0 }}>
                    {rec.secondaryBadge && (
                      <span
                        style={{
                          fontSize: 7,
                          fontWeight: 700,
                          padding: '1px 4px',
                          borderRadius: 99,
                          backgroundColor: theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(23,22,23,0.07)',
                          color: theme === 'dark' ? '#D4D4DC' : '#48474B',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {rec.secondaryBadge}
                      </span>
                    )}
                    {rec.badge && (
                      <span
                        style={{
                          fontSize: 7.5,
                          fontWeight: 700,
                          padding: '1px 5px',
                          borderRadius: 99,
                          backgroundColor: 'rgba(220, 20, 60, 0.12)',
                          color: '#DC143C',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {rec.badge}
                      </span>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    lineHeight: 1.2,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {rec.title}
                </div>
                {rec.subtitle && (
                  <div
                    style={{
                      fontSize: 8,
                      color: theme === 'dark' ? '#A4A4B0' : '#6E6D73',
                      marginTop: 2,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {rec.subtitle}
                  </div>
                )}
              </div>

              {/* Detailed Data Key-Value Rows */}
              {rec.details && rec.details.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                    padding: '4px 5px',
                    borderRadius: 5,
                    backgroundColor: theme === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(23,22,23,0.035)',
                  }}
                >
                  {rec.details.slice(0, 3).map((d, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 7.5,
                        lineHeight: 1.2,
                      }}
                    >
                      <span style={{ color: theme === 'dark' ? '#8E8E98' : '#6E6D73', flexShrink: 0 }}>{d.label}</span>
                      <span
                        style={{
                          fontWeight: 600,
                          color: theme === 'dark' ? '#EBEBF0' : '#171617',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {d.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Telemetry Progress Bar */}
              {rec.progress && (
                <div>
                  {rec.progress.label && (
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 7,
                        color: theme === 'dark' ? '#A4A4B0' : '#6E6D73',
                        marginBottom: 2,
                      }}
                    >
                      <span>{rec.progress.label}</span>
                      <span style={{ fontWeight: 700 }}>{Math.round(rec.progress.percent)}%</span>
                    </div>
                  )}
                  <div
                    style={{
                      width: '100%',
                      height: 4,
                      borderRadius: 99,
                      backgroundColor: theme === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(23,22,23,0.1)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.max(0, Math.min(100, rec.progress.percent))}%`,
                        height: '100%',
                        borderRadius: 99,
                        backgroundColor: rec.progress.color || rec.accent || '#DC143C',
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Bottom Metrics + Compact Interactive Buttons */}
              <div
                style={{
                  borderTop: theme === 'dark' ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(23,22,23,0.08)',
                  paddingTop: 4,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                {(rec.metricPrimary || rec.metricSecondary) && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                    <span style={{ fontSize: 9.5, fontWeight: 800 }}>
                      {rec.metricPrimary || ''}
                    </span>
                    <span style={{ fontSize: 7.5, color: '#059669', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {rec.metricSecondary || ''}
                    </span>
                  </div>
                )}

                {rec.actions && rec.actions.length > 0 && (
                  <div
                    data-folder-action="true"
                    style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {rec.actions.slice(0, 3).map((act, idx) => {
                      const bg =
                        act.variant === 'primary'
                          ? '#DC143C'
                          : act.variant === 'danger'
                          ? 'rgba(220, 38, 38, 0.14)'
                          : theme === 'dark'
                          ? 'rgba(255,255,255,0.09)'
                          : 'rgba(23,22,23,0.07)';
                      const fg =
                        act.variant === 'primary'
                          ? '#FFFFFF'
                          : act.variant === 'danger'
                          ? '#EF4444'
                          : theme === 'dark'
                          ? '#F5F5F5'
                          : '#171617';
                      return (
                        <button
                          key={idx}
                          type="button"
                          data-folder-action="true"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            act.onClick();
                          }}
                          style={{
                            flex: 1,
                            minWidth: 0,
                            border: 'none',
                            borderRadius: 4,
                            padding: '2.5px 4px',
                            fontSize: 7.5,
                            fontWeight: 700,
                            cursor: 'pointer',
                            backgroundColor: bg,
                            color: fg,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {act.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ),
        }));

        return (
          <div
            key={grp.id}
            className="card"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '28px 20px 18px 20px',
              minHeight: Math.round(300 * folderSize),
              gap: 16,
            }}
          >
            <div style={{ paddingTop: 18, paddingBottom: 8 }}>
              <Folder
                label={grp.label}
                items={folderEntries}
                color={grp.color || '#DC143C'}
                paperColor={theme === 'dark' ? '#1E1E24' : '#FFFFFF'}
                theme={theme}
                size={folderSize}
                variant={variant}
                frost={0.08}
                layout="spread"
                peek
                draggable
                zoomOnClick
                onItemClick={(_item, idx) => {
                  const rec = pageRecords[idx];
                  if (rec?.onOpen) rec.onOpen();
                }}
              />
            </div>

            <div
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderTop: '1px solid var(--border-subtle)',
                paddingTop: 12,
                gap: 8,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>{grp.label}</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  {grp.records.length} {grp.records.length === 1 ? 'record' : 'records'} &bull; Click cards to zoom &amp; act
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                {totalPages > 1 && (
                  <>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '4px 6px' }}
                      disabled={currentPage === 0}
                      onClick={() =>
                        setGroupPages((prev) => ({ ...prev, [grp.id]: Math.max(0, currentPage - 1) }))
                      }
                      title="Previous 6 sheets"
                    >
                      <ChevronLeft size={12} />
                    </button>
                    <span style={{ fontSize: 11, fontWeight: 700, padding: '0 4px', color: 'var(--text-secondary)' }}>
                      {currentPage + 1}/{totalPages}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '4px 6px' }}
                      disabled={currentPage >= totalPages - 1}
                      onClick={() =>
                        setGroupPages((prev) => ({ ...prev, [grp.id]: Math.min(totalPages - 1, currentPage + 1) }))
                      }
                      title="Next 6 sheets"
                    >
                      <ChevronRight size={12} />
                    </button>
                  </>
                )}
                <span className="badge badge-neutral">{grp.records.length}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
