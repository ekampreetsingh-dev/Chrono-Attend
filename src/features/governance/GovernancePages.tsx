import { useMemo, useState } from 'react';
import { CheckCheck, Bell, Search } from 'lucide-react';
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
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(50);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return db.auditLogs;
    return db.auditLogs.filter(
      (log) =>
        log.actorName.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.summary.toLowerCase().includes(q) ||
        (log.details ?? '').toLowerCase().includes(q),
    );
  }, [db.auditLogs, search]);

  return (
    <div>
      <PageHeader
        title="Audit Logs"
        subtitle="Immutable chronological record of attendance submissions, corrections, leave decisions, and device events."
        badge={<Badge label={`${filtered.length} events`} tone="info" />}
      />
      <div className="ca-card" style={{ padding: 'var(--space-4)', marginBottom: 'var(--space-4)' }}>
        <label htmlFor="audit-q" className="ca-label">Search audit trail</label>
        <div style={{ position: 'relative', maxWidth: 420 }}>
          <Search size={16} aria-hidden="true" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
          <input
            id="audit-q"
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setVisibleCount(50); }}
            placeholder="Actor, action code, summary, or details…"
            className="ca-input"
            style={{ paddingLeft: 36 }}
          />
        </div>
      </div>
      <div className="ca-card" style={{ overflow: 'hidden' }}>
        <DataTableWrap>
          <table className="ca-table" style={{ minWidth: 760 }}>
            <thead>
              <tr>
                <th>When</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Summary & Details</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, visibleCount).map((log) => (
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
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ padding: 'var(--space-8)', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No audit events match this search query.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </DataTableWrap>
        {filtered.length > visibleCount && (
          <div style={{ padding: 'var(--space-3) var(--space-4)', fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', borderTop: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <span>Showing {visibleCount} of {filtered.length} events.</span>
            <button type="button" onClick={() => setVisibleCount((n) => n + 50)} className="ca-btn ca-btn-secondary ca-btn-sm">
              Load more ({Math.min(50, filtered.length - visibleCount)})
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
