import { useMemo, useState } from 'react';
import { Search, Edit3, AlertTriangle, Download } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useData } from '../../app/DataContext';
import { useToast } from '../../app/ToastContext';
import { TEACHER_STATUS_META, todayIso } from '../../lib/format';
import { AttendanceCorrectionSchema } from '../../lib/validation';
import { exportToCsv } from '../../lib/exports';
import type { TeacherAttendanceStatus } from '../../types/domain';
import { Badge, DataTableWrap, Modal, PageHeader } from '../../components/ui/Primitives';
import { SelectDropdown } from '../../components/ui/SelectDropdown';

const ALL_STATUSES: TeacherAttendanceStatus[] = [
  'present',
  'absent',
  'late',
  'half_day',
  'on_leave',
  'holiday',
  'weekly_off',
  'incomplete_punch',
];

export function TeacherAttendancePage({ teacherSelfOnly = false }: { teacherSelfOnly?: boolean }) {
  const { user } = useAuth();
  const { db, correctTeacherAttendance } = useData();
  const { pushToast } = useToast();

  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [editing, setEditing] = useState<{
    teacherId: string;
    teacherName: string;
    currentStatus: TeacherAttendanceStatus;
    checkIn: string;
    checkOut: string;
  } | null>(null);
  const [newStatus, setNewStatus] = useState<TeacherAttendanceStatus>('present');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const isAdmin = user?.role === 'admin' && !teacherSelfOnly;
  const selfTeacherId = user?.teacherId ?? '';

  const defaultStatusForDate = useMemo(() => {
    if (db.settings.holidays.some((h) => h.date === selectedDate)) return 'holiday' as TeacherAttendanceStatus;
    const dow = new Date(`${selectedDate}T12:00:00Z`).getUTCDay();
    if (db.settings.weeklyOffDays.includes(dow)) return 'weekly_off' as TeacherAttendanceStatus;
    return 'absent' as TeacherAttendanceStatus;
  }, [db.settings.holidays, db.settings.weeklyOffDays, selectedDate]);

  const rows = useMemo(() => {
    const teachers = isAdmin
      ? db.teachers.filter((t) => t.approvalStatus === 'approved')
      : db.teachers.filter((t) => t.id === selfTeacherId);

    if (!isAdmin) {
      // Personal historical view for teacher
      return db.teacherAttendance
        .filter((r) => r.teacherId === selfTeacherId)
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((rec) => {
          const teacher = teachers[0];
          return { teacher, rec, date: rec.date };
        })
        .filter((item) => (statusFilter === 'all' ? true : item.rec.status === statusFilter));
    }

    return teachers
      .map((teacher) => {
        const rec = db.teacherAttendance.find(
          (r) => r.teacherId === teacher.id && r.date === selectedDate,
        );
        return { teacher, rec, date: selectedDate };
      })
      .filter((item) => {
        const q = search.trim().toLowerCase();
        const matchesSearch =
          !q ||
          item.teacher.fullName.toLowerCase().includes(q) ||
          item.teacher.employeeCode.toLowerCase().includes(q) ||
          item.teacher.department.toLowerCase().includes(q);
        const st = item.rec?.status ?? defaultStatusForDate;
        const matchesStatus = statusFilter === 'all' || st === statusFilter;
        return matchesSearch && matchesStatus;
      });
  }, [db.teachers, db.teacherAttendance, defaultStatusForDate, isAdmin, search, selectedDate, selfTeacherId, statusFilter]);

  const openCorrection = (item: (typeof rows)[number]) => {
    if (!item.teacher) return;
    const current = item.rec?.status ?? defaultStatusForDate;
    setEditing({
      teacherId: item.teacher.id,
      teacherName: item.teacher.fullName,
      currentStatus: current,
      checkIn: item.rec?.checkIn ?? '',
      checkOut: item.rec?.checkOut ?? '',
    });
    setNewStatus(current);
    setCheckIn(item.rec?.checkIn ?? '');
    setCheckOut(item.rec?.checkOut ?? '');
    setReason('');
    setFormError(null);
  };

  const submitCorrection = () => {
    if (!editing || !user) return;
    setFormError(null);
    const parsed = AttendanceCorrectionSchema.safeParse({ newStatus, checkIn, checkOut, reason });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Please review the fields.');
      return;
    }
    if (parsed.data.checkIn && parsed.data.checkOut && parsed.data.checkOut < parsed.data.checkIn) {
      setFormError('Check-out time cannot be earlier than check-in time.');
      return;
    }
    correctTeacherAttendance(
      {
        teacherId: editing.teacherId,
        date: selectedDate,
        status: parsed.data.newStatus,
        checkIn: parsed.data.checkIn || undefined,
        checkOut: parsed.data.checkOut || undefined,
        reason: parsed.data.reason,
      },
      { name: user.fullName, role: user.role },
    );
    pushToast({
      title: 'Attendance record updated',
      description: `${editing.teacherName} marked ${TEACHER_STATUS_META[parsed.data.newStatus].label} with audit log.`,
      tone: 'success',
    });
    setEditing(null);
  };

  const handleExport = () => {
    exportToCsv(
      isAdmin ? `teacher-attendance-${selectedDate}.csv` : 'my-attendance-history.csv',
      ['Date', 'Code', 'Teacher', 'Department', 'Status', 'Check In', 'Check Out', 'Late (min)', 'Source', 'Remarks'],
      rows.map(({ teacher, rec, date }) => [
        date,
        teacher?.employeeCode ?? '',
        teacher?.fullName ?? '',
        teacher?.department ?? '',
        rec?.status ?? defaultStatusForDate,
        rec?.checkIn ?? '',
        rec?.checkOut ?? '',
        rec?.lateMinutes ?? 0,
        rec?.source ?? 'system',
        rec?.remarks ?? '',
      ]),
    );
    pushToast({ title: 'CSV exported', description: `${rows.length} teacher attendance rows downloaded.`, tone: 'info' });
  };

  const incompleteCount = rows.filter((r) => r.rec?.status === 'incomplete_punch').length;

  return (
    <div>
      <PageHeader
        title={isAdmin ? 'Teacher Attendance' : 'My Attendance'}
        subtitle={
          isAdmin
            ? 'Review daily biometric punches, flag late arrivals or missing check-outs, and apply audited corrections.'
            : 'Your personal check-in/check-out punch log and attendance history.'
        }
        badge={
          incompleteCount > 0 ? (
            <Badge label={`${incompleteCount} incomplete punch${incompleteCount > 1 ? 'es' : ''}`} tone="accent" />
          ) : undefined
        }
        actions={
          <button type="button" onClick={handleExport} className="ca-btn ca-btn-secondary">
            <Download size={16} aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        }
      />

      {/* Filter Toolbar */}
      <div
        className="ca-card"
        style={{
          padding: 'var(--space-4)',
          marginBottom: 'var(--space-5)',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))',
          gap: 'var(--space-3)',
          alignItems: 'end',
        }}
      >
        {isAdmin && (
          <div>
            <label htmlFor="ta-date" className="ca-label">Attendance date</label>
            <input
              id="ta-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="ca-input ca-tabular"
            />
          </div>
        )}
        {isAdmin && (
          <div>
            <label htmlFor="ta-search" className="ca-label">Search teacher</label>
            <div style={{ position: 'relative' }}>
              <Search
                size={16}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                  pointerEvents: 'none',
                }}
              />
              <input
                id="ta-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, code, department…"
                className="ca-input"
                style={{ paddingLeft: 36 }}
              />
            </div>
          </div>
        )}
        <div>
          <label htmlFor="ta-status" className="ca-label">Status filter</label>
          <SelectDropdown
            id="ta-status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'All statuses' },
              ...ALL_STATUSES.map((s) => ({
                value: s,
                label: TEACHER_STATUS_META[s].label,
                dotColor:
                  TEACHER_STATUS_META[s].tone === 'success'
                    ? 'var(--status-success-dot)'
                    : TEACHER_STATUS_META[s].tone === 'error'
                      ? 'var(--status-error-dot)'
                      : TEACHER_STATUS_META[s].tone === 'warning'
                        ? 'var(--status-warning-dot)'
                        : TEACHER_STATUS_META[s].tone === 'info'
                          ? 'var(--status-info-dot)'
                          : TEACHER_STATUS_META[s].tone === 'accent'
                            ? 'var(--action-primary)'
                            : 'var(--text-muted)',
              })),
            ]}
          />
        </div>
      </div>

      {/* Table */}
      <div className="ca-card" style={{ overflow: 'hidden' }}>
        <DataTableWrap>
          <table className="ca-table" style={{ minWidth: 740 }}>
            <thead>
              <tr>
                <th>{isAdmin ? 'Teacher' : 'Date'}</th>
                <th>Department</th>
                <th>Status</th>
                <th>Check-in</th>
                <th>Check-out</th>
                <th>Late</th>
                <th>Source</th>
                {isAdmin && (
                  <th style={{ textAlign: 'right' }}>Action</th>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => {
                const st: TeacherAttendanceStatus = item.rec?.status ?? defaultStatusForDate;
                const meta = TEACHER_STATUS_META[st];
                return (
                  <tr
                    key={`${item.teacher?.id}-${item.date}`}
                    style={{ borderBottom: '1px solid var(--border-subtle)' }}
                  >
                    <td style={{ padding: '13px 16px' }}>
                      {isAdmin ? (
                        <div>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{item.teacher?.fullName}</div>
                          <div className="ca-tabular" style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>
                            {item.teacher?.employeeCode} {item.teacher?.deviceUserId ? `· ${item.teacher.deviceUserId}` : '· Unmapped ID'}
                          </div>
                        </div>
                      ) : (
                        <span className="ca-tabular" style={{ fontWeight: 600 }}>{item.date}</span>
                      )}
                    </td>
                    <td style={{ padding: '13px 16px', color: 'var(--text-secondary)' }}>{item.teacher?.department}</td>
                    <td style={{ padding: '13px 16px' }}>
                      <Badge label={meta.label} tone={meta.tone} />
                      {item.rec?.correctedAt && (
                        <span style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                          Corrected v{item.rec.version}
                        </span>
                      )}
                    </td>
                    <td className="ca-tabular" style={{ padding: '13px 16px', fontWeight: 500 }}>{item.rec?.checkIn ?? '—'}</td>
                    <td className="ca-tabular" style={{ padding: '13px 16px', fontWeight: 500 }}>
                      {item.rec?.checkOut ?? (st === 'incomplete_punch' ? <span style={{ color: 'var(--action-soft-ink)' }}>Missing</span> : '—')}
                    </td>
                    <td className="ca-tabular" style={{ padding: '13px 16px', color: (item.rec?.lateMinutes ?? 0) > 0 ? 'var(--status-warning-text)' : 'var(--text-muted)' }}>
                      {(item.rec?.lateMinutes ?? 0) > 0 ? `${item.rec?.lateMinutes}m` : '0m'}
                    </td>
                    <td style={{ padding: '13px 16px', textTransform: 'capitalize', color: 'var(--text-secondary)' }}>
                      {item.rec?.source ?? 'system'}
                    </td>
                    {isAdmin && (
                      <td style={{ padding: '13px 16px', textAlign: 'right' }}>
                        <button
                          type="button"
                          onClick={() => openCorrection(item)}
                          className="ca-btn ca-btn-secondary ca-btn-sm"
                        >
                          <Edit3 size={14} aria-hidden="true" />
                          <span>Correct</span>
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 8 : 7} style={{ padding: 'var(--space-8)', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No teacher attendance records match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </DataTableWrap>
      </div>

      {/* Correction Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Correct attendance — ${editing?.teacherName ?? ''}`}
        subtitle={`Date: ${selectedDate}. All manual overrides are permanently written to the audit log.`}
        footer={
          <>
            <button type="button" onClick={() => setEditing(null)} className="ca-btn ca-btn-ghost">Cancel</button>
            <button type="button" onClick={submitCorrection} className="ca-btn ca-btn-primary">Save Correction</button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div
            className="ca-well"
            style={{ padding: 'var(--space-3)', display: 'flex', alignItems: 'center', gap: 8, fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)' }}
          >
            <AlertTriangle size={15} style={{ color: 'var(--status-warning-text)', flexShrink: 0 }} aria-hidden="true" />
            <span>
              Original status: <strong>{editing ? TEACHER_STATUS_META[editing.currentStatus].label : ''}</strong>. Original raw biometric events remain immutable.
            </span>
          </div>

          <div>
            <label htmlFor="corr-status" className="ca-label">New status</label>
            <SelectDropdown
              id="corr-status"
              value={newStatus}
              onChange={(v) => setNewStatus(v as TeacherAttendanceStatus)}
              options={ALL_STATUSES.map((s) => ({
                value: s,
                label: TEACHER_STATUS_META[s].label,
                dotColor:
                  TEACHER_STATUS_META[s].tone === 'success'
                    ? 'var(--status-success-dot)'
                    : TEACHER_STATUS_META[s].tone === 'error'
                      ? 'var(--status-error-dot)'
                      : TEACHER_STATUS_META[s].tone === 'warning'
                        ? 'var(--status-warning-dot)'
                        : TEACHER_STATUS_META[s].tone === 'info'
                          ? 'var(--status-info-dot)'
                          : TEACHER_STATUS_META[s].tone === 'accent'
                            ? 'var(--action-primary)'
                            : 'var(--text-muted)',
              }))}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: 'var(--space-3)' }}>
            <div>
              <label htmlFor="corr-in" className="ca-label">Check-in (HH:mm)</label>
              <input id="corr-in" type="time" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className="ca-input ca-tabular" />
            </div>
            <div>
              <label htmlFor="corr-out" className="ca-label">Check-out (HH:mm)</label>
              <input id="corr-out" type="time" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="ca-input ca-tabular" />
            </div>
          </div>

          <div>
            <label htmlFor="corr-reason" className="ca-label">Audit reason (required)</label>
            <textarea
              id="corr-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why this attendance record is being adjusted…"
              className="ca-input"
              style={{ paddingTop: 10, paddingBottom: 10, minHeight: 84, resize: 'vertical' }}
            />
          </div>

          {formError && (
            <p role="alert" style={{ fontSize: 'var(--fs-xs)', color: 'var(--status-error-text)', fontWeight: 500 }}>
              {formError}
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
