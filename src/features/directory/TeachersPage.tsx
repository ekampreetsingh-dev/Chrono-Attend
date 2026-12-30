import { useState, type FormEvent } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { useData } from '../../app/DataContext';
import { useToast } from '../../app/ToastContext';
import { RegisterTeacherSchema } from '../../lib/validation';
import { Badge, DataTableWrap, Modal, PageHeader } from '../../components/ui/Primitives';

export function TeachersPage() {
  const { user } = useAuth();
  const { db, addTeacher, setTeacherApproval } = useData();
  const { pushToast } = useToast();

  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    department: 'Science',
    designation: 'TGT Science',
    shiftStart: '08:00',
    shiftEnd: '14:30',
    deviceUserId: '',
  });
  const [error, setError] = useState<string | null>(null);

  const actor = { name: user?.fullName ?? 'Admin', role: user?.role ?? 'admin' };

  const filtered = db.teachers.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.fullName.toLowerCase().includes(q) ||
      t.employeeCode.toLowerCase().includes(q) ||
      t.department.toLowerCase().includes(q) ||
      (t.deviceUserId ?? '').toLowerCase().includes(q)
    );
  });

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = RegisterTeacherSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check form fields.');
      return;
    }
    const emailLower = parsed.data.email.trim().toLowerCase();
    if (db.teachers.some((t) => t.email.trim().toLowerCase() === emailLower)) {
      setError(`A teacher with email "${parsed.data.email}" already exists.`);
      return;
    }
    const devIdUpper = parsed.data.deviceUserId?.trim().toUpperCase();
    if (devIdUpper && db.teachers.some((t) => t.deviceUserId?.trim().toUpperCase() === devIdUpper)) {
      setError(`Device ID "${parsed.data.deviceUserId}" is already assigned to another teacher.`);
      return;
    }
    if (parsed.data.shiftEnd <= parsed.data.shiftStart) {
      setError('Shift end time must be after shift start time.');
      return;
    }
    addTeacher({ ...parsed.data, deviceUserId: parsed.data.deviceUserId || undefined }, actor);
    setAddOpen(false);
    setForm({ fullName: '', email: '', phone: '', department: 'Science', designation: 'TGT Science', shiftStart: '08:00', shiftEnd: '14:30', deviceUserId: '' });
    pushToast({ title: 'Teacher added to directory', tone: 'success' });
  };

  return (
    <div>
      <PageHeader
        title="Teachers"
        subtitle="Manage faculty records, approval queue, shift timings, and biometric device user ID mappings."
        actions={
          <button type="button" onClick={() => setAddOpen(true)} className="ca-btn ca-btn-primary">
            <Plus size={16} aria-hidden="true" />
            <span>Add Teacher</span>
          </button>
        }
      />

      <div className="ca-card" style={{ padding: 'var(--space-4)', marginBottom: 'var(--space-5)' }}>
        <label htmlFor="t-search" className="ca-label">Search directory</label>
        <div style={{ position: 'relative', maxWidth: 420 }}>
          <Search size={16} aria-hidden="true" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
          <input id="t-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, code, department, or device ID…" className="ca-input" style={{ paddingLeft: 36 }} />
        </div>
      </div>

      <div className="ca-card" style={{ overflow: 'hidden' }}>
        <DataTableWrap>
          <table className="ca-table" style={{ minWidth: 780 }}>
            <thead>
              <tr>
                <th>Teacher</th>
                <th>Department</th>
                <th>Shift</th>
                <th>Device ID</th>
                <th>Approval</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ fontWeight: 600 }}>{t.fullName}</div>
                    <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{t.employeeCode} · {t.email}</div>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <div>{t.department}</div>
                    <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>{t.designation}</div>
                  </td>
                  <td className="ca-tabular" style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>{t.shiftStart} – {t.shiftEnd}</td>
                  <td className="ca-tabular" style={{ padding: '12px 16px' }}>
                    {t.deviceUserId ? <Badge label={t.deviceUserId} tone="info" /> : <Badge label="Unmapped" tone="warning" />}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <Badge
                      label={t.approvalStatus.charAt(0).toUpperCase() + t.approvalStatus.slice(1)}
                      tone={t.approvalStatus === 'approved' ? 'success' : t.approvalStatus === 'pending' ? 'warning' : 'error'}
                    />
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    {t.approvalStatus === 'pending' ? (
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          onClick={() => {
                            setTeacherApproval(t.id, 'approved', actor);
                            pushToast({ title: `${t.fullName} approved`, tone: 'success' });
                          }}
                          className="ca-btn ca-btn-secondary ca-btn-sm"
                          style={{ color: 'var(--status-success-text)' }}
                        >
                          <Check size={14} aria-hidden="true" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTeacherApproval(t.id, 'rejected', actor);
                            pushToast({ title: `${t.fullName} rejected`, tone: 'info' });
                          }}
                          className="ca-btn ca-btn-danger ca-btn-sm"
                          aria-label={`Reject ${t.fullName}`}
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      </div>
                    ) : t.approvalStatus === 'rejected' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setTeacherApproval(t.id, 'approved', actor);
                          pushToast({ title: `${t.fullName} re-approved`, tone: 'success' });
                        }}
                        className="ca-btn ca-btn-secondary ca-btn-sm"
                        style={{ color: 'var(--status-success-text)' }}
                      >
                        <Check size={14} aria-hidden="true" />
                        <span>Approve</span>
                      </button>
                    ) : (
                      <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>Active</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableWrap>
      </div>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add teacher"
        subtitle="New staff can be mapped to a biometric terminal ID immediately or later."
        footer={
          <>
            <button type="button" onClick={() => setAddOpen(false)} className="ca-btn ca-btn-ghost">Cancel</button>
            <button type="submit" form="add-teacher-form" className="ca-btn ca-btn-primary">Add Teacher</button>
          </>
        }
      >
        <form id="add-teacher-form" onSubmit={handleAdd} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div>
            <label htmlFor="nt-name" className="ca-label">Full name</label>
            <input id="nt-name" className="ca-input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: 'var(--space-3)' }}>
            <div>
              <label htmlFor="nt-email" className="ca-label">School email</label>
              <input id="nt-email" type="email" className="ca-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label htmlFor="nt-phone" className="ca-label">Phone</label>
              <input id="nt-phone" className="ca-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: 'var(--space-3)' }}>
            <div>
              <label htmlFor="nt-dept" className="ca-label">Department</label>
              <input id="nt-dept" className="ca-input" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
            </div>
            <div>
              <label htmlFor="nt-desig" className="ca-label">Designation</label>
              <input id="nt-desig" className="ca-input" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(130px, 100%), 1fr))', gap: 'var(--space-3)' }}>
            <div>
              <label htmlFor="nt-start" className="ca-label">Shift start</label>
              <input id="nt-start" type="time" className="ca-input ca-tabular" value={form.shiftStart} onChange={(e) => setForm({ ...form, shiftStart: e.target.value })} />
            </div>
            <div>
              <label htmlFor="nt-end" className="ca-label">Shift end</label>
              <input id="nt-end" type="time" className="ca-input ca-tabular" value={form.shiftEnd} onChange={(e) => setForm({ ...form, shiftEnd: e.target.value })} />
            </div>
            <div>
              <label htmlFor="nt-dev" className="ca-label">Device ID</label>
              <input id="nt-dev" className="ca-input ca-tabular" placeholder="BIO-1015" value={form.deviceUserId} onChange={(e) => setForm({ ...form, deviceUserId: e.target.value })} />
            </div>
          </div>
          {error && <p role="alert" style={{ fontSize: 'var(--fs-xs)', color: 'var(--status-error-text)' }}>{error}</p>}
        </form>
      </Modal>
    </div>
  );
}
