import { Layers } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useData } from '../../app/DataContext';
import { Badge, PageHeader } from '../../components/ui/Primitives';

export function ClassesPage({ myClassesOnly = false }: { myClassesOnly?: boolean }) {
  const { user } = useAuth();
  const { db } = useData();
  const teacherId = user?.teacherId ?? 't-01';

  const sections = myClassesOnly
    ? db.sections.filter((s) => db.classAssignments.some((a) => a.teacherId === teacherId && a.sectionId === s.id))
    : db.sections;

  return (
    <div>
      <PageHeader
        title={myClassesOnly ? 'My Classes' : 'Classes & Sections'}
        subtitle={
          myClassesOnly
            ? 'Sections assigned to you along with roll-call marking permissions.'
            : 'Academic structure, room assignments, class teacher ownership, and enrollment counts.'
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', gap: 'var(--space-4)' }}>
        {sections.map((sec) => {
          const cls = db.classes.find((c) => c.id === sec.classId);
          const enrolled = db.students.filter((st) => st.sectionId === sec.id).length;
          const assignments = db.classAssignments.filter((a) => a.sectionId === sec.id);
          const classTeacher = assignments.find((a) => a.isClassTeacher);
          const ctInfo = classTeacher ? db.teachers.find((t) => t.id === classTeacher.teacherId) : null;
          const myAssign = myClassesOnly ? assignments.find((a) => a.teacherId === teacherId) : null;

          return (
            <div key={sec.id} className="ca-card" style={{ padding: 'var(--space-5)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ width: 38, height: 38, borderRadius: 'var(--radius-md)', display: 'grid', placeItems: 'center', background: 'var(--action-soft-bg)', color: 'var(--action-soft-ink)', border: '1px solid var(--action-soft-border)' }}>
                    <Layers size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <h2 style={{ fontSize: 'var(--fs-md)', fontWeight: 600 }}>{cls?.name} — {sec.name}</h2>
                    <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{sec.room} · {cls?.department}</p>
                  </div>
                </div>
                {myClassesOnly && myAssign ? (
                  <Badge
                    label={myAssign.isClassTeacher ? 'Class teacher' : myAssign.canMarkAttendance ? 'Can mark' : 'Read only'}
                    tone={myAssign.isClassTeacher ? 'accent' : myAssign.canMarkAttendance ? 'success' : 'neutral'}
                  />
                ) : (
                  <Badge label={`${enrolled} / ${sec.capacity}`} tone="info" />
                )}
              </div>

              <div className="ca-well" style={{ padding: 'var(--space-3)', fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)' }}>
                <div><strong>Class Teacher:</strong> {ctInfo?.fullName ?? 'Unassigned'}</div>
                <div style={{ marginTop: 4 }}><strong>Enrolled Students:</strong> <span className="ca-tabular">{enrolled}</span></div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
