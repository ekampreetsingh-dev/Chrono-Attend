import { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { useData } from '../../app/DataContext';
import { useToast } from '../../app/ToastContext';
import { exportToCsv, exportToExcel, exportToPrintablePdf } from '../../lib/exports';
import { DataTableWrap, PageHeader } from '../../components/ui/Primitives';

type ReportKind =
  | 'daily_teachers'
  | 'monthly_teachers'
  | 'class_summary'
  | 'late_arrivals'
  | 'missing_punches'
  | 'leave_report';

const REPORT_OPTIONS: Array<{ id: ReportKind; label: string; desc: string }> = [
  { id: 'daily_teachers', label: 'Daily Teacher Attendance', desc: 'Complete punch and status breakdown by teacher.' },
  { id: 'monthly_teachers', label: 'Teacher Attendance Summary', desc: 'Cumulative present, late, absent, and leave totals.' },
  { id: 'class_summary', label: 'Class & Section Summary', desc: 'Submitted classroom totals and attendance rates.' },
  { id: 'late_arrivals', label: 'Late Arrival Report', desc: 'Teachers arriving past the grace window.' },
  { id: 'missing_punches', label: 'Missing Punch Report', desc: 'Incomplete check-in or check-out punch pairs.' },
  { id: 'leave_report', label: 'Leave Register', desc: 'All teacher leave applications and review outcomes.' },
];

export function ReportsPage() {
  const { db } = useData();
  const { pushToast } = useToast();
  const [kind, setKind] = useState<ReportKind>('monthly_teachers');

  const dataset = useMemo(() => {
    switch (kind) {
      case 'daily_teachers':
        return {
          title: 'Daily Teacher Attendance Report',
          headers: ['Date', 'Code', 'Teacher', 'Department', 'Status', 'Check In', 'Check Out', 'Late (min)'],
          rows: [...db.teacherAttendance]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((r) => {
              const t = db.teachers.find((x) => x.id === r.teacherId);
              return [r.date, t?.employeeCode ?? '', t?.fullName ?? '', t?.department ?? '', r.status, r.checkIn ?? '—', r.checkOut ?? '—', r.lateMinutes];
            }),
        };
      case 'monthly_teachers':
        return {
          title: 'Teacher-Wise Cumulative Summary',
          headers: ['Code', 'Teacher', 'Department', 'Present', 'Late', 'Absent', 'Leave', 'Incomplete', 'Attendance %'],
          rows: db.teachers
            .filter((t) => t.approvalStatus === 'approved')
            .map((t) => {
              const recs = db.teacherAttendance.filter((r) => r.teacherId === t.id);
              const present = recs.filter((r) => r.status === 'present').length;
              const late = recs.filter((r) => r.status === 'late').length;
              const absent = recs.filter((r) => r.status === 'absent').length;
              const leave = recs.filter((r) => r.status === 'on_leave').length;
              const incomplete = recs.filter((r) => r.status === 'incomplete_punch').length;
              const attended = present + late + incomplete + recs.filter((r) => r.status === 'half_day').length;
              const rate = recs.length > 0 ? Math.round((attended / recs.length) * 100) : 0;
              return [t.employeeCode, t.fullName, t.department, present, late, absent, leave, incomplete, `${rate}%`];
            }),
        };
      case 'class_summary':
        return {
          title: 'Class & Section Attendance Summary',
          headers: ['Date', 'Class', 'Section', 'Total', 'Present', 'Absent', 'Leave', 'Half-day', 'Rate %'],
          rows: [...db.studentSubmissions]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((s) => {
              const cls = db.classes.find((c) => c.id === s.classId);
              const sec = db.sections.find((x) => x.id === s.sectionId);
              const rate = s.totalStudents > 0 ? Math.round(((s.presentCount + s.halfDayCount) / s.totalStudents) * 100) : 0;
              return [s.date, cls?.name ?? '', sec?.name ?? '', s.totalStudents, s.presentCount, s.absentCount, s.leaveCount, s.halfDayCount, `${rate}%`];
            }),
        };
      case 'late_arrivals':
        return {
          title: 'Late Arrival Report',
          headers: ['Date', 'Code', 'Teacher', 'Check In', 'Late (min)', 'Remarks'],
          rows: db.teacherAttendance
            .filter((r) => r.lateMinutes > 0 || r.status === 'late')
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((r) => {
              const t = db.teachers.find((x) => x.id === r.teacherId);
              return [r.date, t?.employeeCode ?? '', t?.fullName ?? '', r.checkIn ?? '—', r.lateMinutes, r.remarks ?? ''];
            }),
        };
      case 'missing_punches':
        return {
          title: 'Missing Punch Report',
          headers: ['Date', 'Code', 'Teacher', 'Check In', 'Check Out', 'Note'],
          rows: db.teacherAttendance
            .filter((r) => r.status === 'incomplete_punch')
            .map((r) => {
              const t = db.teachers.find((x) => x.id === r.teacherId);
              return [r.date, t?.employeeCode ?? '', t?.fullName ?? '', r.checkIn ?? 'Missing', r.checkOut ?? 'Missing', r.remarks ?? 'Review punch terminal logs'];
            }),
        };
      case 'leave_report':
        return {
          title: 'Leave Applications Report',
          headers: ['Teacher', 'Category', 'Start Date', 'End Date', 'Days', 'Status', 'Reviewed By'],
          rows: db.leaves.map((l) => {
            const t = db.teachers.find((x) => x.id === l.teacherId);
            return [t?.fullName ?? '', l.category, l.startDate, l.endDate, l.days, l.status, l.reviewedBy ?? '—'];
          }),
        };
    }
  }, [db, kind]);

  const handleCsv = () => {
    exportToCsv(`chronoattend-${kind}.csv`, dataset.headers, dataset.rows);
    pushToast({ title: 'CSV downloaded', description: `${dataset.rows.length} rows exported safely.`, tone: 'success' });
  };

  const handleExcel = () => {
    exportToExcel(`chronoattend-${kind}.xls`, dataset.title, dataset.headers, dataset.rows);
    pushToast({ title: 'Excel report downloaded', description: 'Ready to open in Microsoft Excel or LibreOffice Calc.', tone: 'success' });
  };

  const handlePdf = () => {
    const opened = exportToPrintablePdf(dataset.title, `${db.settings.schoolName} · ${db.settings.academicYear}`, dataset.headers, dataset.rows);
    if (opened) {
      pushToast({ title: 'Print / PDF view opened', tone: 'info' });
    } else {
      pushToast({ title: 'Popup blocked', description: 'Allow popups for this site to open the printable PDF report.', tone: 'warning' });
    }
  };

  return (
    <div>
      <PageHeader
        title="Reports & Analytics"
        subtitle="Generate audit-ready attendance reports and export cleanly to CSV, Excel, or printable PDF."
        actions={
          <>
            <button type="button" onClick={handleCsv} className="ca-btn ca-btn-secondary">
              <FileText size={16} aria-hidden="true" />
              <span>CSV</span>
            </button>
            <button type="button" onClick={handleExcel} className="ca-btn ca-btn-secondary">
              <FileSpreadsheet size={16} aria-hidden="true" />
              <span>Excel</span>
            </button>
            <button type="button" onClick={handlePdf} className="ca-btn ca-btn-primary">
              <Printer size={16} aria-hidden="true" />
              <span>PDF / Print</span>
            </button>
          </>
        }
      />

      {/* Report Selector Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(210px, 100%), 1fr))',
          gap: 'var(--space-3)',
          marginBottom: 'var(--space-5)',
        }}
      >
        {REPORT_OPTIONS.map((opt) => {
          const active = opt.id === kind;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setKind(opt.id)}
              aria-pressed={active}
              className="ca-card ca-card-interactive"
              style={{
                padding: 'var(--space-4)',
                textAlign: 'left',
                borderColor: active ? 'var(--action-primary)' : 'var(--border-default)',
                background: active ? 'var(--action-soft-bg)' : 'var(--surface-card)',
              }}
            >
              <div style={{ fontSize: 'var(--fs-sm)', fontWeight: 600, color: active ? 'var(--action-soft-ink)' : 'var(--text-primary)' }}>
                {opt.label}
              </div>
              <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', marginTop: 4 }}>{opt.desc}</div>
            </button>
          );
        })}
      </div>

      {/* Preview Table */}
      <div className="ca-card" style={{ overflow: 'hidden' }}>
        <div style={{ padding: 'var(--space-4) var(--space-5)', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ fontSize: 'var(--fs-lg)', fontWeight: 600 }}>{dataset.title}</h2>
          <span className="ca-tabular" style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>
            {dataset.rows.length > 60 ? `Previewing 60 of ${dataset.rows.length} rows (exports include all)` : `${dataset.rows.length} rows`}
          </span>
        </div>
        <DataTableWrap>
          <table className="ca-table" style={{ minWidth: 700 }}>
            <thead>
              <tr>
                {dataset.headers.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dataset.rows.slice(0, 60).map((row, rIdx) => (
                <tr key={rIdx} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="ca-tabular" style={{ padding: '11px 16px', color: cIdx === 0 || cIdx === 1 ? 'var(--text-primary)' : 'var(--text-secondary)', fontWeight: cIdx === 1 ? 500 : 400 }}>
                      {String(cell ?? '—')}
                    </td>
                  ))}
                </tr>
              ))}
              {dataset.rows.length === 0 && (
                <tr>
                  <td colSpan={dataset.headers.length} style={{ padding: 'var(--space-8)', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No records match this report criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </DataTableWrap>
      </div>
    </div>
  );
}
