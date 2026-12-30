import {
  LayoutDashboard,
  UserCheck,
  GraduationCap,
  ClipboardCheck,
  Cpu,
  CalendarClock,
  Users,
  BookOpen,
  Layers,
  BarChart3,
  Bell,
  History,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Sun,
  Moon,
  Monitor,
  ShieldCheck,
  Clock,
  MoreHorizontal,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { RouteId, UserRole } from '../../types/domain';

export interface NavItemConfig {
  id: RouteId;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  group: string;
  badgeKey?: 'pendingLeaves' | 'unreadNotifications' | 'deviceIssues';
}

export interface AdminCategory {
  id: 'ops' | 'infra' | 'people' | 'config';
  label: string;
  pillLabel: string;
  items: NavItemConfig[];
}

export const ADMIN_CATEGORIES: AdminCategory[] = [
  {
    id: 'ops',
    label: 'Attendance Operations',
    pillLabel: 'Ops',
    items: [
      { id: 'overview', label: 'Overview', shortLabel: 'Home', icon: LayoutDashboard, group: 'Attendance Operations' },
      { id: 'teacher-attendance', label: 'Teacher Attendance', shortLabel: 'Staff', icon: UserCheck, group: 'Attendance Operations' },
      { id: 'student-attendance', label: 'Student Attendance', shortLabel: 'Students', icon: GraduationCap, group: 'Attendance Operations' },
      { id: 'attendance-management', label: 'Attendance Management', shortLabel: 'Records', icon: ClipboardCheck, group: 'Attendance Operations' },
      { id: 'leave-management', label: 'Leave Management', shortLabel: 'Leaves', icon: CalendarClock, group: 'Attendance Operations', badgeKey: 'pendingLeaves' },
    ],
  },
  {
    id: 'infra',
    label: 'Devices & Analytics',
    pillLabel: 'Devices',
    items: [
      { id: 'biometric-devices', label: 'Biometric Devices', shortLabel: 'Devices', icon: Cpu, group: 'Devices & Analytics', badgeKey: 'deviceIssues' },
      { id: 'reports', label: 'Reports & Analytics', shortLabel: 'Reports', icon: BarChart3, group: 'Devices & Analytics' },
    ],
  },
  {
    id: 'people',
    label: 'School Directory',
    pillLabel: 'People',
    items: [
      { id: 'teachers', label: 'Teachers', shortLabel: 'Teachers', icon: Users, group: 'School Directory' },
      { id: 'students', label: 'Students', shortLabel: 'Students', icon: BookOpen, group: 'School Directory' },
      { id: 'classes', label: 'Classes & Sections', shortLabel: 'Classes', icon: Layers, group: 'School Directory' },
    ],
  },
  {
    id: 'config',
    label: 'Governance & Settings',
    pillLabel: 'Config',
    items: [
      { id: 'notifications', label: 'Notifications', shortLabel: 'Alerts', icon: Bell, group: 'Governance & Settings', badgeKey: 'unreadNotifications' },
      { id: 'audit-logs', label: 'Audit Logs', shortLabel: 'Audit', icon: History, group: 'Governance & Settings' },
      { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings, group: 'Governance & Settings' },
    ],
  },
];

export const ADMIN_NAV: NavItemConfig[] = ADMIN_CATEGORIES.flatMap((c) => c.items);

export const TEACHER_NAV: NavItemConfig[] = [
  { id: 'overview', label: 'Overview', shortLabel: 'Home', icon: LayoutDashboard, group: 'Workspace' },
  { id: 'my-attendance', label: 'My Attendance', shortLabel: 'Punches', icon: Clock, group: 'Workspace' },
  { id: 'my-classes', label: 'My Classes', shortLabel: 'Classes', icon: Layers, group: 'Workspace' },
  { id: 'mark-attendance', label: 'Mark Student Attendance', shortLabel: 'Mark', icon: ClipboardCheck, group: 'Workspace' },
  { id: 'attendance-history', label: 'Attendance History', shortLabel: 'History', icon: History, group: 'Records' },
  { id: 'my-leaves', label: 'Leave Applications', shortLabel: 'Leaves', icon: CalendarClock, group: 'Records' },
  { id: 'notifications', label: 'Notifications', shortLabel: 'Alerts', icon: Bell, group: 'Account', badgeKey: 'unreadNotifications' },
  { id: 'profile', label: 'Profile & Settings', shortLabel: 'Settings', icon: Settings, group: 'Account' },
];

export function getNavForRole(role: UserRole): NavItemConfig[] {
  return role === 'admin' ? ADMIN_NAV : TEACHER_NAV;
}

export function getMobilePrimaryTabs(role: UserRole): NavItemConfig[] {
  if (role === 'admin') {
    return [
      ADMIN_NAV.find((i) => i.id === 'overview')!,
      ADMIN_NAV.find((i) => i.id === 'teacher-attendance')!,
      ADMIN_NAV.find((i) => i.id === 'student-attendance')!,
      ADMIN_NAV.find((i) => i.id === 'notifications')!,
    ];
  }
  return [
    TEACHER_NAV.find((i) => i.id === 'overview')!,
    TEACHER_NAV.find((i) => i.id === 'mark-attendance')!,
    TEACHER_NAV.find((i) => i.id === 'my-attendance')!,
    TEACHER_NAV.find((i) => i.id === 'notifications')!,
  ];
}

export function categoryForAdminRoute(routeId: RouteId): AdminCategory['id'] {
  const found = ADMIN_CATEGORIES.find((c) => c.items.some((it) => it.id === routeId));
  return found?.id ?? 'ops';
}

export {
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Sun,
  Moon,
  Monitor,
  ShieldCheck,
  Bell,
  MoreHorizontal,
};
