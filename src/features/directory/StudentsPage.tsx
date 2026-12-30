import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, Search } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useData } from '../../app/DataContext';
import { useToast } from '../../app/ToastContext';
import { Badge, DataTableWrap, Modal, PageHeader } from '../../components/ui/Primitives';
import { SelectDropdown } from '../../components/ui/SelectDropdown';

export function StudentsPage() {
  const { user } = useAuth();
  const { db, addStudent } = useData();
  const { pushToast } = useToast();

  const [sectionFilter, setSectionFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(60);
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    setVisibleCount(60);
  }, [sectionFilter, search]);
  const [fullName, setFullName] = useState('');
  const [sectionId, setSectionId] = useState(db.sections[0]?.id ?? '');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.students.filter((st) => {
      if (sectionFilter !== 'all' && st.sectionId !== sectionFilter) return false;
      if (!q) return true;
      return st.fullName.toLowerCase().includes(q) || st.admissionNo.toLowerCase().includes(q);
    });
  }, [db.students, search, sectionFilter]);

  const handleEnroll = (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !user) return;
    const sec = db.sections.find((s) => s.id === sectionId);
    if (!sec) return;
    const maxRoll = Math.max(0, ...db.students.filter((s) => s.sectionId === sectionId).map((s) => s.rollNo));
    const maxAdm = Math.max(
      2500,
      ...db.students.map((s) => Number.parseInt(s.admissionNo.replace(/\D+/g, ''), 10) || 0),
    );
    addStudent(
      {
        admissionNo: `ADM-${maxAdm + 1}`,
        rollNo: maxRoll + 1,
        fullName: fullName.trim(),
        classId: sec.classId,
        sectionId: sec.id,
        guardianName: guardianName.trim() || 'Parent / Guardian',
        guardianPhone: guardianPhone.trim() || '+91 98000 00000',
      },
      { name: user.fullName, role: user.role },
    );
    setFullName('');
    setGuardianName('');
    setGuardianPhone('');
    setAddOpen(false);
    pushToast({ title: 'Student enrolled', description: `Assigned roll #${maxRoll + 1} in ${sec.name}.`, tone: 'success' });
  };

  return (
    <div>
      <PageHeader
        title="Students"
        subtitle={`Student roster across ${db.sections.length} sections. Student logins are disabled in v1 by design.`}
        actions={
          <button type="button" onClick={() => setAddOpen(true)} className="ca-btn ca-btn-primary">
            <Plus size={16} aria-hidden="true" />
            <span>Enroll Student</span>
          </button>
        }
      />

      <div className="ca-card" style={{ padding: 'var(--space-4)', marginBottom: 'var(--space-5)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 'var(--space-3)' }}>
        <div>
          <label htmlFor="st-sec" className="ca-label">Section</label>
          <SelectDropdown
            id="st-sec"
            value={sectionFilter}
            onChange={setSectionFilter}
            searchable
            searchPlaceholder="Search sections…"
            options={[
              { value: 'all', label: `All sections (${db.students.length})` },
              ...db.sections.map((s) => {
                const c = db.classes.find((x) => x.id === s.classId);
                return { value: s.id, label: `${c?.name ?? ''} — ${s.name}`, hint: s.room };
              }),
            ]}
          />
        </div>
        <div>
          <label htmlFor="st-q" className="ca-label">Search student</label>
          <div style={{ position: 'relative' }}>
            <Search size={16} aria-hidden="true" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
            <input id="st-q" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or admission number…" className="ca-input" style={{ paddingLeft: 36 }} />
          </div>
        </div>
      </div>

      <div className="ca-card" style={{ overflow: 'hidden' }}>
        <DataTableWrap>
          <table className="ca-table" style={{ minWidth: 680 }}>
            <thead>
              <tr>
                <th>Admission</th>
                <th>Student</th>
                <th>Class & Section</th>
                <th>Guardian Contact</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, visibleCount).map((st) => {
                const c = db.classes.find((x) => x.id === st.classId);
                const s = db.sections.find((x) => x.id === st.sectionId);
                return (
                  <tr key={st.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td className="ca-tabular" style={{ padding: '11px 16px', color: 'var(--text-muted)', fontWeight: 500 }}>{st.admissionNo}</td>
                    <td style={{ padding: '11px 16px', fontWeight: 600 }}>
                      {st.fullName} <span className="ca-tabular" style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', fontWeight: 400 }}>· Roll #{st.rollNo}</span>
                    </td>
                    <td style={{ padding: '11px 16px' }}>{c?.name} — {s?.name}</td>
                    <td className="ca-tabular" style={{ padding: '11px 16px', color: 'var(--text-secondary)' }}>{st.guardianName} · {st.guardianPhone}</td>
                    <td style={{ padding: '11px 16px' }}><Badge label="Active" tone="success" /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </DataTableWrap>
        {rows.length > visibleCount && (
          <div style={{ padding: 'var(--space-3) var(--space-4)', fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', borderTop: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <span>Showing {visibleCount} of {rows.length} students.</span>
            <button
              type="button"
              onClick={() => setVisibleCount((n) => n + 60)}
              className="ca-btn ca-btn-secondary ca-btn-sm"
            >
              Load more ({Math.min(60, rows.length - visibleCount)})
            </button>
          </div>
        )}
      </div>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Enroll student"
        footer={
          <>
            <button type="button" onClick={() => setAddOpen(false)} className="ca-btn ca-btn-ghost">Cancel</button>
            <button type="submit" form="enroll-student-form" className="ca-btn ca-btn-primary">Enroll Student</button>
          </>
        }
      >
        <form id="enroll-student-form" onSubmit={handleEnroll} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div>
            <label htmlFor="ns-name" className="ca-label">Student full name</label>
            <input id="ns-name" required className="ca-input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div>
            <label htmlFor="ns-sec" className="ca-label">Class & section</label>
            <SelectDropdown
              id="ns-sec"
              value={sectionId}
              onChange={setSectionId}
              options={db.sections.map((s) => {
                const c = db.classes.find((x) => x.id === s.classId);
                return { value: s.id, label: `${c?.name ?? ''} — ${s.name}`, hint: s.room };
              })}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: 'var(--space-3)' }}>
            <div>
              <label htmlFor="ns-gname" className="ca-label">Guardian name</label>
              <input id="ns-gname" className="ca-input" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="ns-gphone" className="ca-label">Guardian phone</label>
              <input id="ns-gphone" className="ca-input" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
