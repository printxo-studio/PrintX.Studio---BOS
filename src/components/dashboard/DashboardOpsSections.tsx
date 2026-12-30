'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Printer,
  ShoppingBag,
  Activity,
  Clock,
  AlertTriangle,
  List,
  LayoutGrid,
} from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { AlertsStack } from '@/components/dashboard/AlertsStack';
import { formatCurrency } from '@/lib/calculations';

interface DashboardOpsSectionsProps {
  printers: any[];
  onlinePrinters: number;
  availablePrinters: number;
  printingPrinters: number;
  availabilityPct: number;
  recentOrders: any[];
  displayJobs: any[];
  tasks: any[];
  notifications: any[];
  unreadAlertsCount?: number;
}

function SubSectionToggle({
  mode,
  onChange,
}: {
  mode: 'list' | 'matrix';
  onChange: (next: 'list' | 'matrix') => void;
}) {
  return (
    <div className="pill-group" style={{ padding: 2 }}>
      <button
        type="button"
        onClick={() => onChange('list')}
        className={`pill-btn ${mode === 'list' ? 'active' : ''}`}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 9px', fontSize: 11 }}
      >
        <List size={12} /> List
      </button>
      <button
        type="button"
        onClick={() => onChange('matrix')}
        className={`pill-btn ${mode === 'matrix' ? 'active' : ''}`}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 9px', fontSize: 11 }}
      >
        <LayoutGrid size={12} /> Matrix
      </button>
    </div>
  );
}

export function DashboardOpsSections({
  printers,
  onlinePrinters,
  availablePrinters,
  printingPrinters,
  availabilityPct,
  recentOrders,
  displayJobs,
  tasks,
  notifications,
  unreadAlertsCount,
}: DashboardOpsSectionsProps) {
  const [printersView, setPrintersView] = useState<'list' | 'matrix'>('list');
  const [ordersView, setOrdersView] = useState<'list' | 'matrix'>('list');
  const [jobsView, setJobsView] = useState<'list' | 'matrix'>('list');
  const [tasksView, setTasksView] = useState<'list' | 'matrix'>('list');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* UPPER OPS GRID: PRINT FARM & RECENT ORDERS */}
      <div className="dashboard-grid-2">
        {/* Print Farm Status & Printer Availability */}
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap' }}>
            <div className="card-title">
              <Printer size={16} color="var(--accent-red)" />
              <span>Print Farm Status &amp; Availability</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <SubSectionToggle mode={printersView} onChange={setPrintersView} />
              <Link href="/printers" style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-red)', textDecoration: 'none' }}>
                All Printers →
              </Link>
            </div>
          </div>

          <div
            style={{
              padding: '12px 16px',
              backgroundColor: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              marginBottom: 14,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 8 }}>
              <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                Fleet Readiness ({onlinePrinters} of {printers.length} online)
              </span>
              <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                {availablePrinters} Idle &bull; {printingPrinters} Printing &bull; {availabilityPct}%
              </span>
            </div>
            <div
              style={{
                width: '100%',
                height: 8,
                backgroundColor: 'var(--chart-track)',
                borderRadius: 'var(--radius-full)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${availabilityPct}%`,
                  height: '100%',
                  backgroundColor: availabilityPct >= 75 ? 'var(--status-success)' : 'var(--status-warning)',
                  borderRadius: 'var(--radius-full)',
                }}
              />
            </div>
          </div>

          {printers.length === 0 ? (
            <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12.5 }}>
              No printers registered yet.
            </div>
          ) : printersView === 'matrix' ? (
            <div
              className="mobile-2col-grid"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
                gap: 10,
              }}
            >
              {printers.map((printer) => {
                const healthColor =
                  printer.status === 'PRINTING'
                    ? 'var(--status-purple)'
                    : printer.status === 'AVAILABLE'
                    ? 'var(--status-success)'
                    : printer.status === 'MAINTENANCE'
                    ? 'var(--status-warning)'
                    : 'var(--border-default)';
                return (
                  <Link
                    key={printer.id}
                    href="/printers"
                    style={{
                      textDecoration: 'none',
                      padding: '12px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--bg-surface-elevated)',
                      border: '1px solid var(--border-subtle)',
                      borderTop: `3px solid ${healthColor}`,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                        <span style={{ fontSize: 10.5, fontFamily: 'monospace', fontWeight: 700, color: 'var(--accent-red)' }}>
                          {printer.printerCode}
                        </span>
                        <StatusBadge status={printer.status} />
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-primary)' }}>{printer.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {printer.nozzleSize}mm &bull; {printer.location || 'Rack 1'}
                      </div>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 11,
                        color: 'var(--text-secondary)',
                        paddingTop: 6,
                        borderTop: '1px solid var(--border-subtle)',
                      }}
                    >
                      <strong>{printer.totalPrintHours}h</strong>
                      <span>{printer.successfulJobs} jobs</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {printers.map((printer) => (
                <div
                  key={printer.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 10,
                    padding: '12px 16px',
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>{printer.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {printer.location || 'Rack 1'} &bull; {printer.nozzleSize}mm {printer.nozzleType}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
                    <div style={{ textAlign: 'right', fontSize: 11.5, color: 'var(--text-secondary)' }}>
                      <div style={{ fontWeight: 600 }}>{printer.totalPrintHours}h logged</div>
                      <div style={{ color: 'var(--text-muted)' }}>{printer.successfulJobs} jobs done</div>
                    </div>
                    <StatusBadge status={printer.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Production Orders */}
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap' }}>
            <div className="card-title">
              <ShoppingBag size={16} color="var(--accent-red)" />
              <span>Recent Production Orders</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <SubSectionToggle mode={ordersView} onChange={setOrdersView} />
              <Link href="/orders" style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-red)', textDecoration: 'none' }}>
                All Orders →
              </Link>
            </div>
          </div>

          {recentOrders.length === 0 ? (
            <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12.5 }}>
              No orders placed yet.
            </div>
          ) : ordersView === 'matrix' ? (
            <div
              className="mobile-2col-grid"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))',
                gap: 10,
              }}
            >
              {recentOrders.map((order) => (
                <Link
                  key={order.id}
                  href={`/orders/${order.id}`}
                  style={{
                    textDecoration: 'none',
                    padding: '12px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--bg-surface-elevated)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                      <span style={{ fontWeight: 800, fontFamily: 'monospace', fontSize: 11.5, color: 'var(--accent-red)' }}>
                        {order.orderNumber}
                      </span>
                      <StatusBadge status={order.overallStatus} />
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--text-primary)' }}>
                      {order.customer?.name || 'Customer'}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      Due: {order.dueDate ? new Date(order.dueDate).toLocaleDateString() : 'Immediate'}
                    </div>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingTop: 6,
                      borderTop: '1px solid var(--border-subtle)',
                    }}
                  >
                    <strong style={{ fontSize: 12.5, color: 'var(--text-primary)' }}>
                      {formatCurrency(order.totalAmount)}
                    </strong>
                    <StatusBadge status={order.paymentStatus} label={order.paymentStatus} />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {recentOrders.map((order) => (
                <div
                  key={order.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 10,
                    padding: '12px 16px',
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>
                      <Link href={`/orders/${order.id}`} style={{ color: 'var(--text-primary)', textDecoration: 'none' }}>
                        {order.orderNumber}
                      </Link>
                      <span style={{ fontWeight: 500, color: 'var(--text-muted)', marginLeft: 8 }}>
                        {order.customer?.name}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      Due: {order.dueDate ? new Date(order.dueDate).toLocaleDateString() : 'Immediate'} &bull; Total:{' '}
                      <strong style={{ color: 'var(--text-secondary)' }}>{formatCurrency(order.totalAmount)}</strong>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <StatusBadge status={order.paymentStatus} label={`Pay: ${order.paymentStatus}`} />
                    <StatusBadge status={order.overallStatus} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* LOWER SECTION: PRODUCTION PROGRESS, TASKS & SYSTEM ALERTS */}
      <div className="dashboard-grid-2">
        {/* Production Progress Queue */}
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap' }}>
            <div className="card-title">
              <Activity size={16} color="var(--accent-red)" />
              <span>Production Progress</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <SubSectionToggle mode={jobsView} onChange={setJobsView} />
              <Link href="/production" style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-red)', textDecoration: 'none' }}>
                Board →
              </Link>
            </div>
          </div>

          {displayJobs.length === 0 ? (
            <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12.5 }}>
              No print jobs recorded yet.
            </div>
          ) : (
            <div
              className={jobsView === 'matrix' ? 'mobile-2col-grid' : undefined}
              style={
                jobsView === 'matrix'
                  ? { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 10 }
                  : { display: 'flex', flexDirection: 'column', gap: 10 }
              }
            >
              {displayJobs.map((job) => {
                const progressPct =
                  typeof job.progressPct === 'number'
                    ? Math.min(100, Math.max(0, job.progressPct))
                    : job.status === 'COMPLETED'
                    ? 100
                    : job.status === 'PRINTING'
                    ? 25
                    : job.status === 'SCHEDULED'
                    ? 20
                    : job.status === 'QUEUED'
                    ? 8
                    : 0;
                return (
                  <div
                    key={job.id}
                    style={{
                      padding: '12px 14px',
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <div style={{ minWidth: 0 }}>
                        <span style={{ fontWeight: 700, fontSize: 12, color: 'var(--accent-red)', fontFamily: 'monospace' }}>
                          {job.jobCode}
                        </span>
                        <div
                          style={{
                            fontSize: 12.5,
                            fontWeight: 600,
                            color: 'var(--text-primary)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {job.product?.name || job.order?.orderNumber || 'Custom Part'}
                        </div>
                      </div>
                      <StatusBadge status={job.status} />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div
                        style={{
                          flex: 1,
                          height: 7,
                          backgroundColor: 'var(--chart-track)',
                          borderRadius: 'var(--radius-full)',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${progressPct}%`,
                            height: '100%',
                            backgroundColor:
                              job.status === 'COMPLETED'
                                ? 'var(--status-success)'
                                : job.status === 'FAILED'
                                ? 'var(--status-danger)'
                                : 'var(--accent-red)',
                            borderRadius: 'var(--radius-full)',
                          }}
                        />
                      </div>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {job.printer?.name || 'Unassigned'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Operational Tasks & Active Alerts */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
          {/* Operational Tasks */}
          <div className="card">
            <div className="card-header" style={{ flexWrap: 'wrap' }}>
              <div className="card-title">
                <Clock size={16} color="var(--accent-red)" />
                <span>Pending Operational Tasks</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <SubSectionToggle mode={tasksView} onChange={setTasksView} />
                <Link href="/tasks" style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-red)', textDecoration: 'none' }}>
                  Tasks →
                </Link>
              </div>
            </div>

            {tasks.length === 0 ? (
              <div style={{ padding: '16px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12.5 }}>
                All daily shop floor tasks completed!
              </div>
            ) : (
              <div
                className={tasksView === 'matrix' ? 'mobile-2col-grid' : undefined}
                style={
                  tasksView === 'matrix'
                    ? { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', gap: 10 }
                    : { display: 'flex', flexDirection: 'column', gap: 8 }
                }
              >
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    style={{
                      display: 'flex',
                      flexDirection: tasksView === 'matrix' ? 'column' : 'row',
                      alignItems: tasksView === 'matrix' ? 'flex-start' : 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '10px 14px',
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 12.5, color: 'var(--text-primary)' }}>{task.title}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        Due: {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'Today'}
                      </div>
                    </div>
                    <StatusBadge status={task.priority} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Real-time Alerts powered by SourceStack */}
          <div className="card">
            <div className="card-header">
              <div className="card-title">
                <AlertTriangle size={16} color="var(--status-warning)" />
                <span>Active Farm Alerts</span>
              </div>
              <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' }}>
                {typeof unreadAlertsCount === 'number' ? unreadAlertsCount : notifications.length} Unread
              </span>
            </div>

            <AlertsStack
              notifications={notifications}
              defaultOpen={true}
              collapseOnOutsideClick={false}
              width="100%"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
