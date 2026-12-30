import { useMemo, useState } from 'react';
import { History, ClipboardCheck } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useData } from '../../app/DataContext';
import { formatTimeAgo } from '../../lib/format';
import { Badge, DataTableWrap, PageHeader } from '../../components/ui/Primitives';

export function AttendanceManagementPage({ historyOnly = false }: { historyOnly?: boolean }) {
  const { user } = useAuth();
  const { db } = useData();
  const [tab, setTab] = useState<'submissions' | 'corrections'>('submissions');
  const [visibleSubs, setVisibleSubs] = useState(40);

  const isTeacher = user?.role === 'teacher';
  const submissions = useMemo(() => {
    const base = [...db.studentSubmissions].sort((a, b) => b.date.localeCompare(a.date));
    if (!isTeacher) return base;
    const assigned = new Set(db.classAssignments.filter((a) => a.teacherId === user?.teacherId).map((a) => a.sectionId));
    return base.filter((s) => assigned.has(s.sectionId));
  }, [db.classAssignments, db.studentSubmissions, isTeacher, user?.teacherId]);

  return (
    <div>
      <PageHeader
        title={historyOnly ? 'Attendance History' : 'Attendance Management'}
        subtitle="Track submitted classroom registers, version revisions, and every manual correction trail."
      />

      {!historyOnly && (
        <div className="ca-well" style={{ display: 'inline-flex', padding: 4, gap: 4, marginBottom: 'var(--space-5)' }}>
          <button
            type="button"
            onClick={() => setTab('submissions')}
            aria-pressed={tab === 'submissions'}
            className="ca-btn ca-btn-sm"
            style={{
              background: tab === 'submissions' ? 'var(--action-primary)' : 'transparent',
              color: tab === 'submissions' ? 'var(--action-primary-ink)' : 'var(--text-secondary)',
            }}
          >
            <ClipboardCheck size={15} aria-hidden="true" />
            <span>Submissions ({submissions.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('corrections')}
            aria-pressed={tab === 'corrections'}
            className="ca-btn ca-btn-sm"
            style={{
              background: tab === 'corrections' ? 'var(--action-primary)' : 'transparent',
              color: tab === 'corrections' ? 'var(--action-primary-ink)' : 'var(--text-secondary)',
            }}
          >
            <History size={15} aria-hidden="true" />
            <span>Corrections ({db.corrections.length})</span>
          </button>
        </div>
      )}

      {(tab === 'submissions' || historyOnly) ? (
        <div className="ca-card" style={{ overflow: 'hidden' }}>
          <DataTableWrap>
            <table className="ca-table" style={{ minWidth: 720 }}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Class & Section</th>
                  <th>Submitted By</th>
                  <th>Totals</th>
                  <th>Revision</th>
                </tr>
              </thead>
              <tbody>
                {submissions.slice(0, visibleSubs).map((sub) => {
                  const cls = db.classes.find((c) => c.id === sub.classId);
                  const sec = db.sections.find((s) => s.id === sub.sectionId);
                  const teacher = db.teachers.find((t) => t.id === sub.submittedByTeacherId);
                  return (
                    <tr key={sub.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td className="ca-tabular" style={{ padding: '12px 16px', fontWeight: 600 }}>{sub.date}</td>
                      <td style={{ padding: '12px 16px' }}>{cls?.name} — {sec?.name}</td>
                      <td style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>{teacher?.fullName ?? 'Administrator'}</td>
                      <td className="ca-tabular" style={{ padding: '12px 16px' }}>
                        <span style={{ color: 'var(--status-success-text)', fontWeight: 600 }}>{sub.presentCount}P</span>
                        {' · '}
                        <span style={{ color: 'var(--status-error-text)', fontWeight: 600 }}>{sub.absentCount}A</span>
                        {' · '}
                        <span style={{ color: 'var(--status-info-text)', fontWeight: 600 }}>{sub.leaveCount}L</span>
                        {sub.halfDayCount > 0 && (
                          <>
                            {' · '}
                            <span style={{ color: 'var(--status-warning-text)', fontWeight: 600 }}>{sub.halfDayCount}H</span>
                          </>
                        )}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <Badge label={`v${sub.version} · ${sub.locked ? 'Locked' : 'Editable'}`} tone={sub.locked ? 'neutral' : 'info'} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </DataTableWrap>
          {submissions.length > visibleSubs && (
            <div style={{ padding: 'var(--space-3) var(--space-4)', fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', borderTop: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <span>Showing {visibleSubs} of {submissions.length} submissions.</span>
              <button
                type="button"
                onClick={() => setVisibleSubs((n) => n + 40)}
                className="ca-btn ca-btn-secondary ca-btn-sm"
              >
                Load more ({Math.min(40, submissions.length - visibleSubs)})
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="ca-card" style={{ overflow: 'hidden' }}>
          <DataTableWrap>
            <table className="ca-table" style={{ minWidth: 680 }}>
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Date</th>
                  <th>Change</th>
                  <th>Reason</th>
                  <th>By</th>
                </tr>
              </thead>
              <tbody>
                {db.corrections.map((c) => (
                  <tr key={c.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '12px 16px', fontWeight: 600 }}>{c.subjectName}</td>
                    <td className="ca-tabular" style={{ padding: '12px 16px' }}>{c.date}</td>
                    <td style={{ padding: '12px 16px' }}>{c.previousStatus} → {c.newStatus}</td>
                    <td style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>{c.reason}</td>
                    <td style={{ padding: '12px 16px', color: 'var(--text-muted)' }}>
                      {c.requestedBy} · {formatTimeAgo(c.createdAt)}
                    </td>
                  </tr>
                ))}
                {db.corrections.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ padding: 'var(--space-8)', textAlign: 'center', color: 'var(--text-muted)' }}>
                      No manual corrections recorded yet. Make a correction in Teacher Attendance or update a submitted class register to see audit entries here.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </DataTableWrap>
          {submissions.length > visibleSubs && (
            <div style={{ padding: 'var(--space-3) var(--space-4)', fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', borderTop: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <span>Showing {visibleSubs} of {submissions.length} submissions.</span>
              <button
                type="button"
                onClick={() => setVisibleSubs((n) => n + 40)}
                className="ca-btn ca-btn-secondary ca-btn-sm"
              >
                Load more ({Math.min(40, submissions.length - visibleSubs)})
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
