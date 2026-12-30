import { useMemo, useState, type FormEvent } from 'react';
import { CalendarClock, Check, Plus, X as XIcon } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useData } from '../../app/DataContext';
import { useToast } from '../../app/ToastContext';
import { LeaveApplicationSchema } from '../../lib/validation';
import { LEAVE_STATUS_META, todayIso } from '../../lib/format';
import type { LeaveApplication, LeaveCategory } from '../../types/domain';
import { Badge, DataTableWrap, Modal, PageHeader } from '../../components/ui/Primitives';
import { SelectDropdown } from '../../components/ui/SelectDropdown';

const CATEGORIES: LeaveCategory[] = ['casual', 'sick', 'earned', 'duty', 'emergency', 'maternity'];

export function LeaveManagementPage({ teacherSelfOnly = false }: { teacherSelfOnly?: boolean }) {
  const { user } = useAuth();
  const { db, submitLeaveApplication, reviewLeaveApplication } = useData();
  const { pushToast } = useToast();

  const isAdmin = user?.role === 'admin' && !teacherSelfOnly;
  const teacherId = user?.teacherId ?? '';

  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [applyOpen, setApplyOpen] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState(db.teachers[0]?.id ?? '');
  const [category, setCategory] = useState<LeaveCategory>('casual');
  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState(todayIso());
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [reviewTarget, setReviewTarget] = useState<LeaveApplication | null>(null);
  const [decision, setDecision] = useState<'approved' | 'rejected'>('approved');
  const [adminRemarks, setAdminRemarks] = useState('');

  const leaves = useMemo(() => {
    const base = isAdmin ? db.leaves : db.leaves.filter((l) => l.teacherId === teacherId);
    return base
      .filter((l) => (statusFilter === 'all' ? true : l.status === statusFilter))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [db.leaves, isAdmin, statusFilter, teacherId]);

  const timelineLeaves = useMemo(() => {
    const base = isAdmin ? db.leaves : db.leaves.filter((l) => l.teacherId === teacherId);
    return base.filter((l) => l.status !== 'rejected').slice(0, 6);
  }, [db.leaves, isAdmin, teacherId]);

  const handleApply = (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError(null);
    const targetTeacherId = isAdmin ? selectedTeacherId : teacherId;
    if (!targetTeacherId) {
      setFormError('Select a teacher before submitting this leave record.');
      return;
    }
    const parsed = LeaveApplicationSchema.safeParse({ category, startDate, endDate, reason });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Check form fields.');
      return;
    }
    const overlapping = db.leaves.find(
      (l) =>
        l.teacherId === targetTeacherId &&
        (l.status === 'pending' || l.status === 'approved') &&
        l.startDate <= parsed.data.endDate &&
        l.endDate >= parsed.data.startDate,
    );
    if (overlapping) {
      setFormError(
        `Overlaps with an existing ${overlapping.status} ${overlapping.category} leave (${overlapping.startDate} to ${overlapping.endDate}).`,
      );
      return;
    }
    submitLeaveApplication(
      { teacherId: targetTeacherId, ...parsed.data },
      { name: user.fullName, role: user.role },
    );
    setApplyOpen(false);
    setReason('');
    pushToast({ title: 'Leave application submitted', description: 'Sent to administration for review.', tone: 'success' });
  };

  const handleReviewSubmit = () => {
    if (!reviewTarget || !user) return;
    reviewLeaveApplication(
      { leaveId: reviewTarget.id, decision, adminRemarks: adminRemarks.trim() },
      { name: user.fullName, role: user.role },
    );
    pushToast({
      title: decision === 'approved' ? 'Leave approved' : 'Leave rejected',
      description: decision === 'approved' ? 'Matching attendance dates updated automatically.' : 'Teacher notified with remarks.',
      tone: decision === 'approved' ? 'success' : 'info',
    });
    setReviewTarget(null);
    setAdminRemarks('');
  };

  return (
    <div>
      <PageHeader
        title={isAdmin ? 'Leave Management' : 'Leave Applications'}
        subtitle={
          isAdmin
            ? 'Approve or reject teacher leave applications. Approvals automatically update attendance records with an audit trail.'
            : 'Apply for leave, track approval status, and review your past leave history.'
        }
        actions={
          !isAdmin ? (
            <button type="button" onClick={() => setApplyOpen(true)} className="ca-btn ca-btn-primary">
              <Plus size={16} aria-hidden="true" />
              <span>Apply for Leave</span>
            </button>
          ) : (
            <button type="button" onClick={() => setApplyOpen(true)} className="ca-btn ca-btn-secondary">
              <Plus size={16} aria-hidden="true" />
              <span>Log Leave</span>
            </button>
          )
        }
      />

      {/* Filter Pills */}
      <div className="ca-well" style={{ display: 'inline-flex', flexWrap: 'wrap', padding: 4, gap: 4, marginBottom: 'var(--space-5)' }}>
        {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            aria-pressed={statusFilter === st}
            className="ca-btn ca-btn-sm"
            style={{
              textTransform: 'capitalize',
              background: statusFilter === st ? 'var(--action-primary)' : 'transparent',
              color: statusFilter === st ? 'var(--action-primary-ink)' : 'var(--text-secondary)',
            }}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Leave Table */}
      <div className="ca-card" style={{ overflow: 'hidden', marginBottom: 'var(--space-6)' }}>
        <DataTableWrap>
          <table className="ca-table" style={{ minWidth: 740 }}>
            <thead>
              <tr>
                <th>Teacher</th>
                <th>Category</th>
                <th>Dates</th>
                <th>Reason</th>
                <th>Status</th>
                {isAdmin && (
                  <th style={{ textAlign: 'right' }}>Action</th>
                )}
              </tr>
            </thead>
            <tbody>
              {leaves.map((lv) => {
                const t = db.teachers.find((x) => x.id === lv.teacherId);
                const meta = LEAVE_STATUS_META[lv.status];
                return (
                  <tr key={lv.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '13px 16px' }}>
                      <div style={{ fontWeight: 600 }}>{t?.fullName ?? lv.teacherId}</div>
                      <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{t?.department}</div>
                    </td>
                    <td style={{ padding: '13px 16px', textTransform: 'capitalize' }}>{lv.category}</td>
                    <td className="ca-tabular" style={{ padding: '13px 16px' }}>
                      <div>{lv.startDate} → {lv.endDate}</div>
                      <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{lv.days} day{lv.days > 1 ? 's' : ''}</div>
                    </td>
                    <td style={{ padding: '13px 16px', maxWidth: 260, color: 'var(--text-secondary)' }}>
                      <div>{lv.reason}</div>
                      {lv.adminRemarks && (
                        <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', marginTop: 4 }}>
                          Note: {lv.adminRemarks}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '13px 16px' }}>
                      <Badge label={meta.label} tone={meta.tone} />
                    </td>
                    {isAdmin && (
                      <td style={{ padding: '13px 16px', textAlign: 'right' }}>
                        {lv.status === 'pending' ? (
                          <div style={{ display: 'inline-flex', gap: 6 }}>
                            <button
                              type="button"
                              onClick={() => { setReviewTarget(lv); setDecision('approved'); setAdminRemarks(''); }}
                              className="ca-btn ca-btn-secondary ca-btn-sm"
                              style={{ color: 'var(--status-success-text)' }}
                            >
                              <Check size={14} aria-hidden="true" />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => { setReviewTarget(lv); setDecision('rejected'); setAdminRemarks(''); }}
                              className="ca-btn ca-btn-danger ca-btn-sm"
                            >
                              <XIcon size={14} aria-hidden="true" />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>Reviewed</span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
              {leaves.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} style={{ padding: 'var(--space-8)', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No leave applications match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </DataTableWrap>
      </div>

      {/* Upcoming Leave Calendar Strip */}
      <div className="ca-card" style={{ padding: 'var(--space-5)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 'var(--space-4)' }}>
          <CalendarClock size={18} style={{ color: 'var(--action-soft-ink)' }} aria-hidden="true" />
          <h2 style={{ fontSize: 'var(--fs-lg)', fontWeight: 600 }}>Approved & Pending Leave Timeline</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(230px, 100%), 1fr))', gap: 'var(--space-3)' }}>
          {timelineLeaves.map((l) => {
            const t = db.teachers.find((x) => x.id === l.teacherId);
            const meta = LEAVE_STATUS_META[l.status];
            return (
              <div key={l.id} className="ca-well" style={{ padding: 'var(--space-3)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 'var(--fs-sm)', fontWeight: 600 }}>{t?.fullName ?? 'Teacher'}</span>
                  <Badge label={meta.label} tone={meta.tone} />
                </div>
                <div className="ca-tabular" style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', marginTop: 6 }}>
                  {l.startDate} to {l.endDate} ({l.days}d {l.category})
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Apply Leave Modal */}
      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Submit leave application"
        subtitle="Provide dates, category, and reason for administrative review."
        footer={
          <>
            <button type="button" onClick={() => setApplyOpen(false)} className="ca-btn ca-btn-ghost">Cancel</button>
            <button type="submit" form="leave-apply-form" className="ca-btn ca-btn-primary">Submit Application</button>
          </>
        }
      >
        <form id="leave-apply-form" onSubmit={handleApply} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {isAdmin && (
            <div>
              <label htmlFor="lv-teacher" className="ca-label">Teacher</label>
              <SelectDropdown
                id="lv-teacher"
                value={selectedTeacherId}
                onChange={setSelectedTeacherId}
                searchable
                searchPlaceholder="Search teachers…"
                options={db.teachers.map((t) => ({
                  value: t.id,
                  label: t.fullName,
                  hint: `${t.employeeCode} · ${t.department}`,
                }))}
              />
            </div>
          )}
          <div>
            <label htmlFor="lv-cat" className="ca-label">Leave category</label>
            <SelectDropdown
              id="lv-cat"
              value={category}
              onChange={(v) => setCategory(v as LeaveCategory)}
              options={CATEGORIES.map((c) => ({
                value: c,
                label: `${c.charAt(0).toUpperCase() + c.slice(1)} leave`,
              }))}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: 'var(--space-3)' }}>
            <div>
              <label htmlFor="lv-start" className="ca-label">Start date</label>
              <input id="lv-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="ca-input ca-tabular" />
            </div>
            <div>
              <label htmlFor="lv-end" className="ca-label">End date</label>
              <input id="lv-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="ca-input ca-tabular" />
            </div>
          </div>
          <div>
            <label htmlFor="lv-reason" className="ca-label">Reason</label>
            <textarea
              id="lv-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Briefly explain the leave request…"
              className="ca-input"
              style={{ paddingTop: 10, paddingBottom: 10, minHeight: 84, resize: 'vertical' }}
            />
          </div>
          {formError && <p role="alert" style={{ fontSize: 'var(--fs-xs)', color: 'var(--status-error-text)' }}>{formError}</p>}
        </form>
      </Modal>

      {/* Admin Review Modal */}
      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={decision === 'approved' ? 'Approve leave application' : 'Reject leave application'}
        subtitle={
          reviewTarget
            ? `${db.teachers.find((x) => x.id === reviewTarget.teacherId)?.fullName ?? ''} · ${reviewTarget.startDate} to ${reviewTarget.endDate}`
            : ''
        }
        footer={
          <>
            <button type="button" onClick={() => setReviewTarget(null)} className="ca-btn ca-btn-ghost">Cancel</button>
            <button
              type="button"
              onClick={handleReviewSubmit}
              className={decision === 'approved' ? 'ca-btn ca-btn-primary' : 'ca-btn ca-btn-danger'}
            >
              Confirm {decision === 'approved' ? 'Approval' : 'Rejection'}
            </button>
          </>
        }
      >
        <div>
          <label htmlFor="lv-remarks" className="ca-label">Administrator remarks</label>
          <textarea
            id="lv-remarks"
            rows={3}
            value={adminRemarks}
            onChange={(e) => setAdminRemarks(e.target.value)}
            placeholder="Optional substitution or review note…"
            className="ca-input"
            style={{ paddingTop: 10, paddingBottom: 10, minHeight: 84, resize: 'vertical' }}
          />
        </div>
      </Modal>
    </div>
  );
}
