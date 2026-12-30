import { useMemo, useState } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  CalendarClock,
  GraduationCap,
  ClipboardCheck,
  Cpu,
  ArrowUpRight,
  Clock,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useData } from '../../app/DataContext';
import { DEVICE_STATUS_META, formatDateShort, formatTimeAgo, shiftIsoDate, todayIso } from '../../lib/format';
import { Badge, KpiCard, PageHeader } from '../../components/ui/Primitives';
import type { RouteId } from '../../types/domain';

export function AdminOverview({ onNavigate }: { onNavigate: (r: RouteId) => void }) {
  const { db } = useData();
  const [range, setRange] = useState<'7d' | '14d'>('7d');
  const today = todayIso();

  const stats = useMemo(() => {
    const approvedTeachers = db.teachers.filter((t) => t.approvalStatus === 'approved');
    const todayTeacherRecs = db.teacherAttendance.filter((r) => r.date === today);
    const teachersPresent = todayTeacherRecs.filter(
      (r) => r.status === 'present' || r.status === 'late' || r.status === 'half_day' || r.status === 'incomplete_punch',
    ).length;
    const teachersAbsent = todayTeacherRecs.filter((r) => r.status === 'absent').length;
    const teachersOnLeave = todayTeacherRecs.filter((r) => r.status === 'on_leave').length;
    const teachersLate = todayTeacherRecs.filter((r) => r.status === 'late').length;
    const teachersIncomplete = todayTeacherRecs.filter((r) => r.status === 'incomplete_punch').length;

    const totalStudents = db.students.length;
    const todaySubs = db.studentSubmissions.filter((s) => s.date === today);
    const studentsPresent = todaySubs.reduce((acc, s) => acc + s.presentCount + s.halfDayCount, 0);
    const studentsAbsent = todaySubs.reduce((acc, s) => acc + s.absentCount, 0);

    const pendingLeaves = db.leaves.filter((l) => l.status === 'pending').length;
    const pendingTeacherApprovals = db.teachers.filter((t) => t.approvalStatus === 'pending').length;

    return {
      totalTeachers: approvedTeachers.length,
      teachersPresent,
      teachersAbsent,
      teachersOnLeave,
      teachersLate,
      teachersIncomplete,
      totalStudents,
      studentsPresent,
      studentsAbsent,
      submissionsToday: todaySubs.length,
      totalSections: db.sections.length,
      pendingLeaves,
      pendingTeacherApprovals,
    };
  }, [db, today]);

  const trendData = useMemo(() => {
    const days = range === '7d' ? 7 : 14;
    const out: Array<{ date: string; label: string; present: number; late: number; absent: number }> = [];
    for (let offset = days - 1; offset >= 0; offset -= 1) {
      const iso = shiftIsoDate(today, -offset);
      const dow = new Date(`${iso}T12:00:00Z`).getUTCDay();
      if (dow === 0) continue;
      const recs = db.teacherAttendance.filter((r) => r.date === iso);
      out.push({
        date: iso,
        label: formatDateShort(iso),
        present: recs.filter((r) => r.status === 'present').length,
        late: recs.filter((r) => r.status === 'late' || r.status === 'half_day' || r.status === 'incomplete_punch').length,
        absent: recs.filter((r) => r.status === 'absent').length,
      });
    }
    return out;
  }, [db.teacherAttendance, range, today]);

  const classSummary = useMemo(() => {
    return db.sections.map((sec) => {
      const cls = db.classes.find((c) => c.id === sec.classId);
      const sub = db.studentSubmissions.find((s) => s.sectionId === sec.id && s.date === today);
      const enrolled = db.students.filter((st) => st.sectionId === sec.id).length;
      return {
        sectionId: sec.id,
        name: `${cls?.name ?? ''} ${sec.name}`.trim(),
        enrolled,
        present: sub?.presentCount ?? 0,
        absent: sub?.absentCount ?? 0,
        submitted: Boolean(sub),
        rate: sub && sub.totalStudents > 0 ? Math.round(((sub.presentCount + sub.halfDayCount) / sub.totalStudents) * 100) : 0,
      };
    });
  }, [db.classes, db.sections, db.studentSubmissions, db.students, today]);

  const teacherRate = stats.totalTeachers > 0 ? Math.round((stats.teachersPresent / stats.totalTeachers) * 100) : 0;
  const holidayToday = db.settings.holidays.find((h) => h.date === today);
  const isWeeklyOffToday = db.settings.weeklyOffDays.includes(new Date(`${today}T12:00:00Z`).getUTCDay());
  const nonWorkingLabel = holidayToday ? `Holiday · ${holidayToday.name}` : isWeeklyOffToday ? 'Weekly Off' : null;

  return (
    <div>
      <PageHeader
        title="Operations Overview"
        subtitle={`Live attendance snapshot for ${today} across ${stats.totalSections} sections and ${db.devices.length} biometric terminals.`}
        badge={
          nonWorkingLabel ? (
            <Badge label={nonWorkingLabel} tone="info" />
          ) : (
            <Badge label={`${teacherRate}% Staff Active`} tone="success" />
          )
        }
        actions={
          <>
            <button type="button" onClick={() => onNavigate('teacher-attendance')} className="ca-btn ca-btn-secondary">
              <Clock size={16} aria-hidden="true" />
              <span>Teacher Register</span>
            </button>
            <button type="button" onClick={() => onNavigate('reports')} className="ca-btn ca-btn-primary">
              <span>Open Reports</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </button>
          </>
        }
      />

      {/* Primary KPI Grid — Teacher & Student Metrics */}
      <section aria-label="Key attendance metrics" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
        <KpiCard
          label="Total Teachers"
          value={stats.totalTeachers}
          subtitle={`${stats.pendingTeacherApprovals} pending approval`}
          icon={Users}
          tone="default"
          onClick={() => onNavigate('teachers')}
        />
        <KpiCard
          label="Teachers Present"
          value={stats.teachersPresent}
          subtitle={`${stats.teachersLate} late${stats.teachersIncomplete > 0 ? ` · ${stats.teachersIncomplete} incomplete punch` : ' arrivals today'}`}
          icon={UserCheck}
          tone="success"
          onClick={() => onNavigate('teacher-attendance')}
        />
        <KpiCard
          label="Teachers Absent"
          value={stats.teachersAbsent}
          subtitle={`${stats.teachersOnLeave} on approved leave`}
          icon={UserX}
          tone={stats.teachersAbsent > 0 ? 'error' : 'default'}
          onClick={() => onNavigate('teacher-attendance')}
        />
        <KpiCard
          label="Pending Leaves"
          value={stats.pendingLeaves}
          subtitle="Awaiting administrator decision"
          icon={CalendarClock}
          tone={stats.pendingLeaves > 0 ? 'warning' : 'default'}
          onClick={() => onNavigate('leave-management')}
        />
        <KpiCard
          label="Students Marked Present"
          value={stats.studentsPresent}
          subtitle={`Out of ${stats.totalStudents} enrolled (${stats.studentsAbsent} absent)`}
          icon={GraduationCap}
          tone="accent"
          onClick={() => onNavigate('student-attendance')}
        />
        <KpiCard
          label="Section Submissions"
          value={stats.submissionsToday}
          suffix={` / ${stats.totalSections}`}
          subtitle={`${stats.totalSections - stats.submissionsToday} sections pending roll call`}
          icon={ClipboardCheck}
          tone="info"
          onClick={() => onNavigate('student-attendance')}
        />
      </section>

      {/* Main Analytics Split */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(360px, 100%), 1fr))',
          gap: 'var(--space-5)',
          marginBottom: 'var(--space-6)',
        }}
      >
        {/* Daily Attendance Trend Chart */}
        <div className="ca-card" style={{ padding: 'var(--space-5)', minWidth: 0 }} data-reveal>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--space-3)', marginBottom: 'var(--space-4)', flexWrap: 'wrap' }}>
            <div>
              <h2 style={{ fontSize: 'var(--fs-lg)', fontWeight: 600 }}>Teacher Attendance Trend</h2>
              <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', marginTop: 2 }}>Present, late, and absent counts across recent school days</p>
            </div>
            <div className="ca-well" style={{ display: 'inline-flex', padding: 3, gap: 2 }}>
              {(['7d', '14d'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  aria-pressed={range === r}
                  className="ca-btn ca-btn-sm"
                  style={{
                    minHeight: 30,
                    paddingInline: 12,
                    background: range === r ? 'var(--action-primary)' : 'transparent',
                    color: range === r ? 'var(--action-primary-ink)' : 'var(--text-secondary)',
                  }}
                >
                  {r === '7d' ? '7 days' : '14 days'}
                </button>
              ))}
            </div>
          </div>

          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="caPresentGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--chart-present)" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="var(--chart-present)" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="caLateGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--chart-late)" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="var(--chart-late)" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                <XAxis dataKey="label" stroke="var(--chart-axis)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--chart-axis)" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--surface-raised)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 10,
                    color: 'var(--text-primary)',
                    boxShadow: 'var(--shadow-elevated)',
                    fontSize: 12,
                  }}
                  labelStyle={{ color: 'var(--text-hero)', fontWeight: 600, marginBottom: 4 }}
                  itemStyle={{ color: 'var(--text-primary)' }}
                />
                <Area type="monotone" dataKey="present" name="On time" stroke="var(--chart-present)" strokeWidth={2.2} fill="url(#caPresentGrad)" />
                <Area type="monotone" dataKey="late" name="Late / Partial" stroke="var(--chart-late)" strokeWidth={2} fill="url(#caLateGrad)" />
                <Area type="monotone" dataKey="absent" name="Absent" stroke="var(--chart-absent)" strokeWidth={1.8} fillOpacity={0} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Class-wise Attendance Rate Chart */}
        <div className="ca-card" style={{ padding: 'var(--space-5)', minWidth: 0 }} data-reveal>
          <div style={{ marginBottom: 'var(--space-4)' }}>
            <h2 style={{ fontSize: 'var(--fs-lg)', fontWeight: 600 }}>Today by Class & Section</h2>
            <p style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', marginTop: 2 }}>Present students vs enrolled count (unsubmitted sections appear at 0)</p>
          </div>
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classSummary} margin={{ top: 8, right: 12, left: -18, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                <XAxis
                  dataKey="name"
                  stroke="var(--chart-axis)"
                  fontSize={10.5}
                  tickLine={false}
                  axisLine={false}
                  interval={0}
                  angle={-24}
                  textAnchor="end"
                  height={48}
                  tickFormatter={(v: string) =>
                    v
                      .replace(/^Grade\s+/i, '')
                      .replace(/\bScience\b/i, 'Sci')
                      .replace(/\bCommerce\b/i, 'Com')
                      .replace(/\bHumanities\b/i, 'Hum')
                  }
                />
                <YAxis stroke="var(--chart-axis)" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--surface-raised)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 10,
                    color: 'var(--text-primary)',
                    boxShadow: 'var(--shadow-elevated)',
                    fontSize: 12,
                  }}
                  labelStyle={{ color: 'var(--text-hero)', fontWeight: 600, marginBottom: 4 }}
                  itemStyle={{ color: 'var(--text-primary)' }}
                />
                <Bar dataKey="enrolled" name="Enrolled" fill="var(--text-disabled)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="present" name="Present" fill="var(--chart-primary)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Operational Lower Grid: Biometric Device Health & Recent Activity */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))',
          gap: 'var(--space-5)',
        }}
      >
        <div className="ca-card" style={{ padding: 'var(--space-5)' }} data-reveal>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Cpu size={18} style={{ color: 'var(--action-soft-ink)' }} aria-hidden="true" />
              <h2 style={{ fontSize: 'var(--fs-lg)', fontWeight: 600 }}>Biometric Device Status</h2>
            </div>
            <button type="button" onClick={() => onNavigate('biometric-devices')} className="ca-btn ca-btn-ghost ca-btn-sm">
              Manage
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            {db.devices.map((dev) => {
              const meta = DEVICE_STATUS_META[dev.connectivity];
              return (
                <div
                  key={dev.id}
                  className="ca-well"
                  style={{
                    padding: 'var(--space-3) var(--space-4)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 'var(--space-3)',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 'var(--fs-sm)', fontWeight: 600, color: 'var(--text-primary)' }}>{dev.name}</div>
                    <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>
                      {dev.location} · Sync {dev.lastSyncAt ? formatTimeAgo(dev.lastSyncAt) : 'never'}
                    </div>
                  </div>
                  <Badge label={meta.label} tone={meta.tone} />
                </div>
              );
            })}
          </div>
        </div>

        <div className="ca-card" style={{ padding: 'var(--space-5)' }} data-reveal>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Activity size={18} style={{ color: 'var(--action-soft-ink)' }} aria-hidden="true" />
              <h2 style={{ fontSize: 'var(--fs-lg)', fontWeight: 600 }}>Recent Activity</h2>
            </div>
            <button type="button" onClick={() => onNavigate('audit-logs')} className="ca-btn ca-btn-ghost ca-btn-sm">
              Audit Log
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            {db.auditLogs.slice(0, 5).map((log) => (
              <div
                key={log.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 'var(--space-3)',
                  paddingBottom: 'var(--space-3)',
                  borderBottom: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 'var(--fs-sm)', fontWeight: 500, color: 'var(--text-primary)' }}>{log.summary}</div>
                  <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', marginTop: 2 }}>
                    {log.actorName} ({log.actorRole})
                  </div>
                </div>
                <span className="ca-tabular" style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                  {formatTimeAgo(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
