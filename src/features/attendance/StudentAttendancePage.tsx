import { useEffect, useMemo, useState } from 'react';
import { CheckCheck, Lock, Search, Save, History } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useData } from '../../app/DataContext';
import { useToast } from '../../app/ToastContext';
import { canTeacherMarkSection } from '../../lib/attendanceEngine';
import { STUDENT_STATUS_META, todayIso } from '../../lib/format';
import type { StudentAttendanceStatus } from '../../types/domain';
import { Badge, DataTableWrap, Modal, PageHeader } from '../../components/ui/Primitives';
import { SelectDropdown } from '../../components/ui/SelectDropdown';

export function StudentAttendancePage() {
  const { user } = useAuth();
  const { db, submitStudentAttendance } = useData();
  const { pushToast } = useToast();

  const isAdmin = user?.role === 'admin';
  const teacherId = user?.teacherId ?? '';

  const availableSections = useMemo(() => {
    if (isAdmin) return db.sections;
    const assignedIds = new Set(db.classAssignments.filter((a) => a.teacherId === teacherId).map((a) => a.sectionId));
    return db.sections.filter((s) => assignedIds.has(s.id));
  }, [db.classAssignments, db.sections, isAdmin, teacherId]);

  const [sectionId, setSectionId] = useState(availableSections[0]?.id ?? db.sections[0]?.id ?? '');
  const [date, setDate] = useState(todayIso());
  const [search, setSearch] = useState('');
  const [draftStatuses, setDraftStatuses] = useState<Record<string, StudentAttendanceStatus>>({});
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [overwriteReason, setOverwriteReason] = useState('');
  const [notes, setNotes] = useState('');
  const [isDirty, setIsDirty] = useState(false);

  const today = todayIso();

  const section = db.sections.find((s) => s.id === sectionId) ?? availableSections[0];
  const cls = db.classes.find((c) => c.id === section?.classId);
  const roster = useMemo(
    () => db.students.filter((st) => st.sectionId === section?.id).sort((a, b) => a.rollNo - b.rollNo),
    [db.students, section?.id],
  );
  const existingSubmission = db.studentSubmissions.find((s) => s.sectionId === section?.id && s.date === date);

  const isLockedForUser = Boolean(existingSubmission?.locked) && !isAdmin;
  const canMark =
    !isLockedForUser &&
    (isAdmin || (section ? canTeacherMarkSection(teacherId, section.classId, section.id, db.classAssignments) : false));

  // Keep selected section valid if role/assignments change
  useEffect(() => {
    if (availableSections.length === 0) return;
    if (!availableSections.some((s) => s.id === sectionId)) {
      setSectionId(availableSections[0].id);
    }
  }, [availableSections, sectionId]);

  useEffect(() => {
    const next: Record<string, StudentAttendanceStatus> = {};
    const existingEntries = db.studentEntries.filter((e) => e.sectionId === section?.id && e.date === date);
    roster.forEach((st) => {
      const found = existingEntries.find((e) => e.studentId === st.id);
      next[st.id] = found?.status ?? 'present';
    });
    setDraftStatuses(next);
    setSelectedIds(new Set());
    setNotes(existingSubmission?.notes ?? '');
    setOverwriteReason('');
    setIsDirty(false);
    // Only reset drafts when switching class/section or date — never wipe in-progress edits on unrelated state changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, section?.id]);

  const handleChangeSection = (nextSectionId: string) => {
    if (nextSectionId === sectionId) return;
    if (isDirty && !window.confirm('You have unsaved attendance changes. Discard them and switch section?')) {
      return;
    }
    setSectionId(nextSectionId);
  };

  const handleChangeDate = (nextDate: string) => {
    if (nextDate === date) return;
    if (nextDate > today) {
      pushToast({ title: 'Future date blocked', description: 'Student attendance can only be recorded for today or past dates.', tone: 'warning' });
      return;
    }
    if (isDirty && !window.confirm('You have unsaved attendance changes. Discard them and switch date?')) {
      return;
    }
    setDate(nextDate);
  };

  const filteredRoster = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return roster;
    return roster.filter(
      (st) => st.fullName.toLowerCase().includes(q) || st.admissionNo.toLowerCase().includes(q) || String(st.rollNo).includes(q),
    );
  }, [roster, search]);

  const counts = useMemo(() => {
    const c = { present: 0, absent: 0, on_leave: 0, half_day: 0 };
    roster.forEach((st) => {
      const status = draftStatuses[st.id] ?? 'present';
      c[status] += 1;
    });
    return c;
  }, [draftStatuses, roster]);

  const allowedStatuses: StudentAttendanceStatus[] = db.settings.allowHalfDayStudentAttendance
    ? ['present', 'absent', 'on_leave', 'half_day']
    : ['present', 'absent', 'on_leave'];

  const setAllStatus = (status: StudentAttendanceStatus) => {
    if (!canMark) return;
    const next: Record<string, StudentAttendanceStatus> = {};
    roster.forEach((st) => { next[st.id] = status; });
    setDraftStatuses(next);
    setIsDirty(true);
    pushToast({ title: `All marked ${STUDENT_STATUS_META[status].label}`, tone: 'info' });
  };

  const applyBulkStatus = (status: StudentAttendanceStatus) => {
    if (!canMark || selectedIds.size === 0) return;
    setDraftStatuses((prev) => {
      const next = { ...prev };
      selectedIds.forEach((id) => { next[id] = status; });
      return next;
    });
    setIsDirty(true);
    pushToast({ title: `Updated ${selectedIds.size} selected student${selectedIds.size > 1 ? 's' : ''}`, tone: 'info' });
    setSelectedIds(new Set());
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const confirmSubmit = () => {
    if (!section || !user || !canMark) return;
    if (existingSubmission && !overwriteReason.trim()) {
      pushToast({ title: 'Overwrite reason required', description: 'Explain briefly why this submitted register is being updated.', tone: 'warning' });
      return;
    }
    const entries = roster.map((st) => ({
      studentId: st.id,
      status: draftStatuses[st.id] ?? 'present',
    }));
    const res = submitStudentAttendance(
      {
        classId: section.classId,
        sectionId: section.id,
        date,
        entries,
        notes: notes.trim() || undefined,
        overwriteReason: existingSubmission ? overwriteReason.trim() : undefined,
      },
      { name: user.fullName, role: user.role, teacherId: user.teacherId },
    );
    setConfirmOpen(false);
    if (!res.ok) {
      pushToast({ title: res.message, tone: 'error' });
      return;
    }
    setIsDirty(false);
    pushToast({ title: res.message, tone: 'success' });
  };

  const submittedTeacher = existingSubmission
    ? db.teachers.find((t) => t.id === existingSubmission.submittedByTeacherId)?.fullName ?? 'Administrator'
    : null;

  return (
    <div>
      <PageHeader
        title="Student Attendance"
        subtitle="Select a class, section, and date to mark roll call with bulk controls, confirmation, and revision tracking."
        badge={
          existingSubmission ? (
            <Badge
              label={`Submitted v${existingSubmission.version}${existingSubmission.locked ? ' · Locked' : ''}`}
              tone={existingSubmission.locked ? 'neutral' : 'success'}
            />
          ) : canMark ? (
            <Badge label="Not submitted" tone="warning" />
          ) : (
            <Badge label="Read-only section" tone="neutral" />
          )
        }
        actions={
          <button
            type="button"
            disabled={!canMark || roster.length === 0}
            onClick={() => setConfirmOpen(true)}
            className="ca-btn ca-btn-primary"
          >
            <Save size={16} aria-hidden="true" />
            <span>{existingSubmission ? 'Update Attendance' : 'Submit Attendance'}</span>
          </button>
        }
      />

      {/* Selectors */}
      <div
        className="ca-card"
        style={{
          padding: 'var(--space-4)',
          marginBottom: 'var(--space-5)',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))',
          gap: 'var(--space-3)',
          alignItems: 'end',
        }}
      >
        <div>
          <label htmlFor="sa-section" className="ca-label">Class & Section</label>
          <SelectDropdown
            id="sa-section"
            value={section?.id ?? sectionId}
            onChange={handleChangeSection}
            searchable
            searchPlaceholder="Find class or room…"
            options={availableSections.map((sec) => {
              const c = db.classes.find((x) => x.id === sec.classId);
              return {
                value: sec.id,
                label: `${c?.name ?? ''} — ${sec.name}`,
                hint: `${sec.room} · Capacity ${sec.capacity}`,
              };
            })}
          />
        </div>

        <div>
          <label htmlFor="sa-date" className="ca-label">Date</label>
          <input id="sa-date" type="date" max={today} value={date} onChange={(e) => handleChangeDate(e.target.value)} className="ca-input ca-tabular" />
        </div>

        <div>
          <label htmlFor="sa-search" className="ca-label">Search student</label>
          <div style={{ position: 'relative' }}>
            <Search size={16} aria-hidden="true" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
            <input
              id="sa-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, roll, admission…"
              className="ca-input"
              style={{ paddingLeft: 36 }}
            />
          </div>
        </div>
      </div>

      {/* Authorization Banner for view-only teacher assignment */}
      {!canMark && (
        <div
          className="ca-card"
          style={{
            padding: 'var(--space-4)',
            marginBottom: 'var(--space-5)',
            borderColor: 'var(--status-warning-border)',
            background: 'var(--status-warning-bg)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            color: 'var(--status-warning-text)',
            fontSize: 'var(--fs-sm)',
          }}
        >
          <Lock size={18} aria-hidden="true" />
          <span>
            {isLockedForUser
              ? 'This past attendance submission is locked and can only be modified by an administrator.'
              : 'You have view-only access for this section. Only the assigned class teacher or authorized subject teacher can submit attendance.'}
          </span>
        </div>
      )}

      {/* Summary & Bulk Action Bar */}
      <div
        className="ca-card"
        style={{
          padding: 'var(--space-4)',
          marginBottom: 'var(--space-4)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 'var(--space-3)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          <Badge label={`Present: ${counts.present}`} tone="success" />
          <Badge label={`Absent: ${counts.absent}`} tone="error" />
          <Badge label={`Leave: ${counts.on_leave}`} tone="info" />
          {db.settings.allowHalfDayStudentAttendance && <Badge label={`Half-day: ${counts.half_day}`} tone="warning" />}
          {isDirty && <Badge label="Unsaved changes" tone="accent" />}
          {submittedTeacher && (
            <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', alignSelf: 'center', marginLeft: 4 }}>
              Last saved by {submittedTeacher}
            </span>
          )}
        </div>

        {canMark && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
            {selectedIds.size > 0 ? (
              <>
                <span style={{ fontSize: 'var(--fs-xs)', fontWeight: 600, color: 'var(--action-soft-ink)', alignSelf: 'center' }}>
                  {selectedIds.size} selected:
                </span>
                {allowedStatuses.map((s) => (
                  <button key={s} type="button" onClick={() => applyBulkStatus(s)} className="ca-btn ca-btn-secondary ca-btn-sm">
                    {STUDENT_STATUS_META[s].label}
                  </button>
                ))}
              </>
            ) : (
              <button type="button" onClick={() => setAllStatus('present')} className="ca-btn ca-btn-secondary ca-btn-sm">
                <CheckCheck size={15} aria-hidden="true" />
                <span>Mark all present</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Roster Table */}
      <div className="ca-card" style={{ overflow: 'hidden' }}>
        <DataTableWrap>
          <table className="ca-table" style={{ minWidth: 660 }}>
            <thead>
              <tr>
                {canMark && (
                  <th style={{ width: 48, padding: '4px 6px', textAlign: 'center' }}>
                    <label style={{ display: 'inline-grid', placeItems: 'center', width: 38, height: 38, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        aria-label="Select all students"
                        checked={filteredRoster.length > 0 && selectedIds.size === filteredRoster.length}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedIds(new Set(filteredRoster.map((r) => r.id)));
                          else setSelectedIds(new Set());
                        }}
                        style={{ width: 17, height: 17, accentColor: 'var(--action-primary)', cursor: 'pointer' }}
                      />
                    </label>
                  </th>
                )}
                <th style={{ width: 70 }}>Roll</th>
                <th>Student</th>
                <th>Attendance Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredRoster.map((st) => {
                const status = draftStatuses[st.id] ?? 'present';
                return (
                  <tr key={st.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    {canMark && (
                      <td style={{ padding: '4px 6px', textAlign: 'center' }}>
                        <label style={{ display: 'inline-grid', placeItems: 'center', width: 40, height: 40, cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            aria-label={`Select ${st.fullName}`}
                            checked={selectedIds.has(st.id)}
                            onChange={() => toggleSelect(st.id)}
                            style={{ width: 17, height: 17, accentColor: 'var(--action-primary)', cursor: 'pointer' }}
                          />
                        </label>
                      </td>
                    )}
                    <td className="ca-tabular" style={{ padding: '12px 14px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      #{String(st.rollNo).padStart(2, '0')}
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{st.fullName}</div>
                      <div className="ca-tabular" style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>
                        {st.admissionNo} · Guardian: {st.guardianPhone}
                      </div>
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <div role="group" aria-label={`Status for ${st.fullName}`} style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 6 }}>
                        {allowedStatuses.map((s) => {
                          const meta = STUDENT_STATUS_META[s];
                          const active = status === s;
                          return (
                            <button
                              key={s}
                              type="button"
                              disabled={!canMark}
                              aria-pressed={active}
                              onClick={() => {
                                setDraftStatuses((prev) => ({ ...prev, [st.id]: s }));
                                setIsDirty(true);
                              }}
                              className="ca-btn ca-btn-sm"
                              style={{
                                minHeight: 36,
                                paddingInline: 12,
                                background: active
                                  ? meta.tone === 'success'
                                    ? 'var(--status-success-bg)'
                                    : meta.tone === 'error'
                                      ? 'var(--status-error-bg)'
                                      : meta.tone === 'info'
                                        ? 'var(--status-info-bg)'
                                        : 'var(--status-warning-bg)'
                                  : 'var(--surface-sunken)',
                                color: active
                                  ? meta.tone === 'success'
                                    ? 'var(--status-success-text)'
                                    : meta.tone === 'error'
                                      ? 'var(--status-error-text)'
                                      : meta.tone === 'info'
                                        ? 'var(--status-info-text)'
                                        : 'var(--status-warning-text)'
                                  : 'var(--text-secondary)',
                                borderColor: active
                                  ? meta.tone === 'success'
                                    ? 'var(--status-success-border)'
                                    : meta.tone === 'error'
                                      ? 'var(--status-error-border)'
                                      : meta.tone === 'info'
                                        ? 'var(--status-info-border)'
                                        : 'var(--status-warning-border)'
                                  : 'var(--border-default)',
                              }}
                            >
                              {meta.label}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </DataTableWrap>
      </div>

      {/* Confirmation Modal */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={`Confirm submission — ${cls?.name} ${section?.name}`}
        subtitle={`Date: ${date}. Please verify totals before saving to prevent accidental overwrites.`}
        footer={
          <>
            <button type="button" onClick={() => setConfirmOpen(false)} className="ca-btn ca-btn-ghost">Cancel</button>
            <button type="button" onClick={confirmSubmit} className="ca-btn ca-btn-primary">Confirm & Save</button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: 'var(--space-2)' }}>
            <div className="ca-well" style={{ padding: 'var(--space-3)', textAlign: 'center' }}>
              <div className="ca-display ca-tabular" style={{ fontSize: 'var(--fs-xl)', color: 'var(--status-success-text)' }}>{counts.present}</div>
              <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>Present</div>
            </div>
            <div className="ca-well" style={{ padding: 'var(--space-3)', textAlign: 'center' }}>
              <div className="ca-display ca-tabular" style={{ fontSize: 'var(--fs-xl)', color: 'var(--status-error-text)' }}>{counts.absent}</div>
              <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>Absent</div>
            </div>
            <div className="ca-well" style={{ padding: 'var(--space-3)', textAlign: 'center' }}>
              <div className="ca-display ca-tabular" style={{ fontSize: 'var(--fs-xl)', color: 'var(--status-info-text)' }}>{counts.on_leave}</div>
              <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>Leave</div>
            </div>
            <div className="ca-well" style={{ padding: 'var(--space-3)', textAlign: 'center' }}>
              <div className="ca-display ca-tabular" style={{ fontSize: 'var(--fs-xl)', color: 'var(--status-warning-text)' }}>{counts.half_day}</div>
              <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>Half-day</div>
            </div>
          </div>

          {existingSubmission && (
            <div>
              <label htmlFor="overwrite-reason" className="ca-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <History size={14} aria-hidden="true" />
                  Reason for updating existing submission (v{existingSubmission.version})
                </span>
              </label>
              <input
                id="overwrite-reason"
                type="text"
                value={overwriteReason}
                onChange={(e) => setOverwriteReason(e.target.value)}
                placeholder="e.g. Late arrival verified after morning assembly"
                className="ca-input"
              />
            </div>
          )}

          <div>
            <label htmlFor="sa-notes" className="ca-label">Optional register notes</label>
            <input
              id="sa-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any classroom notes for administration…"
              className="ca-input"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
