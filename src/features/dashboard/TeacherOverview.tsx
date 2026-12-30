import { CalendarClock, CheckCircle2, ClipboardCheck, Clock, Layers, ArrowRight } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useData } from '../../app/DataContext';
import { LEAVE_STATUS_META, TEACHER_STATUS_META, todayIso } from '../../lib/format';
import { Badge, KpiCard, PageHeader } from '../../components/ui/Primitives';
import type { RouteId } from '../../types/domain';

export function TeacherOverview({ onNavigate }: { onNavigate: (r: RouteId) => void }) {
  const { user } = useAuth();
  const { db } = useData();
  const today = todayIso();

  const teacherId = user?.teacherId ?? 't-01';
  const myRec = db.teacherAttendance.find((r) => r.teacherId === teacherId && r.date === today);
  const myAssignments = db.classAssignments.filter((a) => a.teacherId === teacherId);
  const authorizedSections = myAssignments.filter((a) => a.isClassTeacher || a.canMarkAttendance);
  const myLeaves = db.leaves.filter((l) => l.teacherId === teacherId);
  const submittedTodayCount = authorizedSections.filter((a) =>
    db.studentSubmissions.some((s) => s.sectionId === a.sectionId && s.date === today),
  ).length;

  const myStatusMeta = myRec ? TEACHER_STATUS_META[myRec.status] : { label: 'Not punched', tone: 'neutral' as const };

  return (
    <div>
      <PageHeader
        title={`Good day, ${user?.fullName.split(' ')[0] ?? 'Teacher'}`}
        subtitle={`Your classroom attendance tasks and punch status for ${today}.`}
        badge={<Badge label={myStatusMeta.label} tone={myStatusMeta.tone} />}
        actions={
          <button type="button" onClick={() => onNavigate('mark-attendance')} className="ca-btn ca-btn-primary">
            <ClipboardCheck size={16} aria-hidden="true" />
            <span>Mark Student Attendance</span>
          </button>
        }
      />

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
        <KpiCard
          label="Assigned Classes"
          value={myAssignments.length}
          subtitle={`${authorizedSections.length} authorized for roll call`}
          icon={Layers}
          tone="default"
          onClick={() => onNavigate('my-classes')}
        />
        <KpiCard
          label="Submitted Today"
          value={submittedTodayCount}
          suffix={` / ${authorizedSections.length}`}
          subtitle={submittedTodayCount === authorizedSections.length ? 'All classes up to date' : 'Pending roll call submission'}
          icon={CheckCircle2}
          tone={submittedTodayCount === authorizedSections.length ? 'success' : 'warning'}
          onClick={() => onNavigate('mark-attendance')}
        />
        <KpiCard
          label="My Pending Leaves"
          value={myLeaves.filter((l) => l.status === 'pending').length}
          subtitle={`${myLeaves.filter((l) => l.status === 'approved').length} approved this year`}
          icon={CalendarClock}
          tone="info"
          onClick={() => onNavigate('my-leaves')}
        />
        <KpiCard
          label="Late Minutes Today"
          value={myRec?.lateMinutes ?? 0}
          suffix="m"
          subtitle={`Check-in: ${myRec?.checkIn ?? 'Pending'} · Out: ${myRec?.checkOut ?? 'Pending'}`}
          icon={Clock}
          tone={myRec && myRec.lateMinutes > 0 ? 'warning' : 'success'}
          onClick={() => onNavigate('my-attendance')}
        />
      </section>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', gap: 'var(--space-5)' }}>
        <div className="ca-card" style={{ padding: 'var(--space-5)' }}>
          <h2 style={{ fontSize: 'var(--fs-lg)', fontWeight: 600, marginBottom: 'var(--space-4)' }}>My Authorized Sections</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            {myAssignments.map((a) => {
              const cls = db.classes.find((c) => c.id === a.classId);
              const sec = db.sections.find((s) => s.id === a.sectionId);
              const sub = db.studentSubmissions.find((s) => s.sectionId === a.sectionId && s.date === today);
              const canMark = a.isClassTeacher || a.canMarkAttendance;
              return (
                <div
                  key={a.id}
                  className="ca-well"
                  style={{
                    padding: 'var(--space-3) var(--space-4)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 'var(--space-3)',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 'var(--fs-sm)', fontWeight: 600 }}>
                      {cls?.name} — {sec?.name} ({a.subject})
                    </div>
                    <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>
                      {a.isClassTeacher ? 'Class Teacher' : canMark ? 'Authorized Subject Teacher' : 'View-only assignment'} · {sec?.room}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {sub ? (
                      <Badge label={`Submitted (${sub.presentCount}/${sub.totalStudents})`} tone="success" />
                    ) : canMark ? (
                      <button type="button" onClick={() => onNavigate('mark-attendance')} className="ca-btn ca-btn-primary ca-btn-sm">
                        <span>Mark</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    ) : (
                      <Badge label="Read only" tone="neutral" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="ca-card" style={{ padding: 'var(--space-5)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
            <h2 style={{ fontSize: 'var(--fs-lg)', fontWeight: 600 }}>Recent Leave Applications</h2>
            <button type="button" onClick={() => onNavigate('my-leaves')} className="ca-btn ca-btn-ghost ca-btn-sm">
              Apply / View all
            </button>
          </div>
          {myLeaves.length === 0 ? (
            <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-muted)' }}>No leave applications submitted yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              {myLeaves.slice(0, 4).map((l) => {
                const meta = LEAVE_STATUS_META[l.status];
                return (
                  <div
                    key={l.id}
                    className="ca-well"
                    style={{ padding: 'var(--space-3) var(--space-4)', display: 'flex', justifyContent: 'space-between', gap: 'var(--space-3)', flexWrap: 'wrap' }}
                  >
                    <div>
                      <div style={{ fontSize: 'var(--fs-sm)', fontWeight: 600, textTransform: 'capitalize' }}>
                        {l.category} leave · {l.days} day{l.days > 1 ? 's' : ''}
                      </div>
                      <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>
                        {l.startDate} to {l.endDate}
                      </div>
                    </div>
                    <Badge label={meta.label} tone={meta.tone} />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
