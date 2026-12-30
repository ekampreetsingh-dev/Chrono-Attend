import { CheckCheck, Bell } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useData } from '../../app/DataContext';
import { formatTimeAgo } from '../../lib/format';
import { Badge, DataTableWrap, EmptyState, PageHeader } from '../../components/ui/Primitives';

export function NotificationsPage() {
  const { user } = useAuth();
  const { db, markNotificationRead, markAllNotificationsRead } = useData();
  const role = user?.role ?? 'teacher';

  const items = db.notifications.filter((n) => n.recipientRole === 'all' || n.recipientRole === role);
  const unread = items.filter((n) => !n.read).length;

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle="Operational alerts for attendance submissions, leave reviews, device failures, and approvals."
        badge={unread > 0 ? <Badge label={`${unread} unread`} tone="accent" /> : <Badge label="All caught up" tone="success" />}
        actions={
          unread > 0 ? (
            <button type="button" onClick={() => markAllNotificationsRead(role)} className="ca-btn ca-btn-secondary">
              <CheckCheck size={16} aria-hidden="true" />
              <span>Mark all read</span>
            </button>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" body="Attendance alerts and approval notices will appear here." />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {items.map((n) => {
            const tone = n.severity === 'error' ? 'error' : n.severity === 'warning' ? 'warning' : n.severity === 'success' ? 'success' : 'info';
            return (
              <div
                key={n.id}
                className="ca-card"
                style={{
                  padding: 'var(--space-4) var(--space-5)',
                  borderColor: n.read ? 'var(--border-default)' : 'var(--action-soft-border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 'var(--space-4)',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ minWidth: 0, flex: '1 1 280px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Badge label={n.category} tone={tone} />
                    {!n.read && <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--action-soft-ink)' }}>NEW</span>}
                    <span className="ca-tabular" style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{formatTimeAgo(n.createdAt)}</span>
                  </div>
                  <h2 style={{ fontSize: 'var(--fs-md)', fontWeight: 600, marginTop: 8 }}>{n.title}</h2>
                  <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-secondary)', marginTop: 4 }}>{n.message}</p>
                </div>
                {!n.read && (
                  <button type="button" onClick={() => markNotificationRead(n.id)} className="ca-btn ca-btn-secondary ca-btn-sm">
                    Mark read
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AuditLogsPage() {
  const { db } = useData();
  return (
    <div>
      <PageHeader
        title="Audit Logs"
        subtitle="Immutable chronological record of attendance submissions, corrections, leave decisions, and device events."
        badge={<Badge label={`${db.auditLogs.length} events`} tone="info" />}
      />
      <div className="ca-card" style={{ overflow: 'hidden' }}>
        <DataTableWrap>
          <table className="ca-table" style={{ minWidth: 760 }}>
            <thead>
              <tr style={{ background: 'var(--surface-sunken)', borderBottom: '1px solid var(--border-default)', textAlign: 'left' }}>
                <th style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--text-secondary)' }}>When</th>
                <th style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--text-secondary)' }}>Actor</th>
                <th style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--text-secondary)' }}>Action</th>
                <th style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--text-secondary)' }}>Summary & Details</th>
              </tr>
            </thead>
            <tbody>
              {db.auditLogs.map((log) => (
                <tr key={log.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  <td className="ca-tabular" style={{ padding: '12px 16px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                    {formatTimeAgo(log.createdAt)}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ fontWeight: 600 }}>{log.actorName}</div>
                    <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', textTransform: 'capitalize' }}>{log.actorRole}</div>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <Badge label={log.action} tone="neutral" />
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ fontWeight: 500 }}>{log.summary}</div>
                    {log.details && <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', marginTop: 2 }}>{log.details}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableWrap>
      </div>
    </div>
  );
}
