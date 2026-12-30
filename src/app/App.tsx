import { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import type { RouteId } from '../types/domain';
import { ThemeProvider } from './ThemeContext';
import { useTheme } from './ThemeContext';
import { DataProvider, useData } from './DataContext';
import { AuthProvider, useAuth } from './AuthContext';
import { ToastProvider } from './ToastContext';
import { ErrorBoundary } from './ErrorBoundary';
import { AppShell } from '../components/layout/AppShell';
import { PageTransition, useBidirectionalReveal } from '../components/motion/MotionPrimitives';
import { LoginScreen } from '../features/auth/LoginScreen';

const AdminOverview = lazy(() => import('../features/dashboard/AdminOverview').then((m) => ({ default: m.AdminOverview })));
const TeacherOverview = lazy(() => import('../features/dashboard/TeacherOverview').then((m) => ({ default: m.TeacherOverview })));
const TeacherAttendancePage = lazy(() => import('../features/attendance/TeacherAttendancePage').then((m) => ({ default: m.TeacherAttendancePage })));
const StudentAttendancePage = lazy(() => import('../features/attendance/StudentAttendancePage').then((m) => ({ default: m.StudentAttendancePage })));
const AttendanceManagementPage = lazy(() => import('../features/attendance/AttendanceManagementPage').then((m) => ({ default: m.AttendanceManagementPage })));
const LeaveManagementPage = lazy(() => import('../features/leaves/LeaveManagementPage').then((m) => ({ default: m.LeaveManagementPage })));
const ReportsPage = lazy(() => import('../features/reports/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const BiometricDevicesPage = lazy(() => import('../features/devices/BiometricDevicesPage').then((m) => ({ default: m.BiometricDevicesPage })));
const TeachersPage = lazy(() => import('../features/directory/TeachersPage').then((m) => ({ default: m.TeachersPage })));
const StudentsPage = lazy(() => import('../features/directory/StudentsPage').then((m) => ({ default: m.StudentsPage })));
const ClassesPage = lazy(() => import('../features/directory/ClassesPage').then((m) => ({ default: m.ClassesPage })));
const NotificationsPage = lazy(() => import('../features/governance/GovernancePages').then((m) => ({ default: m.NotificationsPage })));
const AuditLogsPage = lazy(() => import('../features/governance/GovernancePages').then((m) => ({ default: m.AuditLogsPage })));
const SettingsPage = lazy(() => import('../features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));

const ADMIN_ROUTES = new Set<RouteId>([
  'overview',
  'teacher-attendance',
  'student-attendance',
  'attendance-management',
  'biometric-devices',
  'leave-management',
  'teachers',
  'students',
  'classes',
  'reports',
  'notifications',
  'audit-logs',
  'settings',
]);

const TEACHER_ROUTES = new Set<RouteId>([
  'overview',
  'my-attendance',
  'my-classes',
  'mark-attendance',
  'attendance-history',
  'my-leaves',
  'notifications',
  'profile',
]);

function RouteSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading view" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
      <div className="ca-well" style={{ height: 56, maxWidth: 380, opacity: 0.55 }} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 'var(--space-4)' }}>
        <div className="ca-well" style={{ height: 112, opacity: 0.45 }} />
        <div className="ca-well" style={{ height: 112, opacity: 0.45 }} />
        <div className="ca-well" style={{ height: 112, opacity: 0.45 }} />
        <div className="ca-well" style={{ height: 112, opacity: 0.45 }} />
      </div>
      <div className="ca-well" style={{ height: 280, opacity: 0.4 }} />
    </div>
  );
}

function WorkspaceRouter() {
  const { user, isAuthenticated } = useAuth();
  const { db } = useData();
  useTheme();
  const [route, setRoute] = useState<RouteId>('overview');

  useBidirectionalReveal(`${user?.role ?? 'anon'}-${route}`);

  // Keep browser tab title and favicon synced with custom school branding
  useEffect(() => {
    const school = db.settings.schoolName?.trim() || 'ChronoAttend';
    document.title = `${school} — ChronoAttend`;

    const logoUrl = db.settings.schoolLogoUrl;
    let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (logoUrl) {
      if (!iconLink) {
        iconLink = document.createElement('link');
        iconLink.rel = 'icon';
        document.head.appendChild(iconLink);
      }
      iconLink.href = logoUrl;
    } else if (iconLink) {
      iconLink.remove();
    }
  }, [db.settings.schoolName, db.settings.schoolLogoUrl]);

  // Enforce role permissions on route state (never expose admin routes to teachers)
  useEffect(() => {
    if (!user) return;
    const allowed = user.role === 'admin' ? ADMIN_ROUTES : TEACHER_ROUTES;
    if (!allowed.has(route)) {
      setRoute('overview');
    }
  }, [user, route]);

  if (!isAuthenticated || !user) {
    return <LoginScreen onAuthenticated={() => setRoute('overview')} />;
  }

  const renderPage = () => {
    if (user.role === 'admin') {
      switch (route) {
        case 'overview': return <AdminOverview onNavigate={setRoute} />;
        case 'teacher-attendance': return <TeacherAttendancePage />;
        case 'student-attendance': return <StudentAttendancePage />;
        case 'attendance-management': return <AttendanceManagementPage />;
        case 'biometric-devices': return <BiometricDevicesPage />;
        case 'leave-management': return <LeaveManagementPage />;
        case 'teachers': return <TeachersPage />;
        case 'students': return <StudentsPage />;
        case 'classes': return <ClassesPage />;
        case 'reports': return <ReportsPage />;
        case 'notifications': return <NotificationsPage />;
        case 'audit-logs': return <AuditLogsPage />;
        case 'settings': return <SettingsPage />;
        default: return <AdminOverview onNavigate={setRoute} />;
      }
    }

    switch (route) {
      case 'overview': return <TeacherOverview onNavigate={setRoute} />;
      case 'my-attendance': return <TeacherAttendancePage teacherSelfOnly />;
      case 'my-classes': return <ClassesPage myClassesOnly />;
      case 'mark-attendance': return <StudentAttendancePage />;
      case 'attendance-history': return <AttendanceManagementPage historyOnly />;
      case 'my-leaves': return <LeaveManagementPage teacherSelfOnly />;
      case 'notifications': return <NotificationsPage />;
      case 'profile': return <SettingsPage profileOnly />;
      default: return <TeacherOverview onNavigate={setRoute} />;
    }
  };

  return (
    <AppShell activeRoute={route} onNavigate={setRoute}>
      <ErrorBoundary key={`${user.role}-${route}`}>
        <Suspense fallback={<RouteSkeleton />}>
          <AnimatePresence mode="wait" initial={false}>
            <PageTransition key={`${user.role}-${route}`}>
              {renderPage()}
            </PageTransition>
          </AnimatePresence>
        </Suspense>
      </ErrorBoundary>
    </AppShell>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <DataProvider>
          <AuthProvider>
            <ToastProvider>
              <WorkspaceRouter />
            </ToastProvider>
          </AuthProvider>
        </DataProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
