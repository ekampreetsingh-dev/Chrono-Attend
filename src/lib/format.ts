import type {
  DeviceConnectivity,
  LeaveStatus,
  StudentAttendanceStatus,
  TeacherAttendanceStatus,
} from '../types/domain';

export function formatDateLong(dateStr: string): string {
  const dt = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateShort(dateStr: string): string {
  const dt = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatTimeAgo(iso: string): string {
  const diffMs = Date.now() - Date.parse(iso);
  if (Number.isNaN(diffMs) || diffMs < 0) return 'just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export type BadgeTone = 'success' | 'warning' | 'error' | 'info' | 'accent' | 'neutral';

export const TEACHER_STATUS_META: Record<
  TeacherAttendanceStatus,
  { label: string; tone: BadgeTone }
> = {
  present: { label: 'Present', tone: 'success' },
  absent: { label: 'Absent', tone: 'error' },
  late: { label: 'Late', tone: 'warning' },
  half_day: { label: 'Half-day', tone: 'warning' },
  on_leave: { label: 'On leave', tone: 'info' },
  holiday: { label: 'Holiday', tone: 'neutral' },
  weekly_off: { label: 'Weekly off', tone: 'neutral' },
  incomplete_punch: { label: 'Incomplete punch', tone: 'accent' },
};

export const STUDENT_STATUS_META: Record<
  StudentAttendanceStatus,
  { label: string; short: string; tone: BadgeTone }
> = {
  present: { label: 'Present', short: 'P', tone: 'success' },
  absent: { label: 'Absent', short: 'A', tone: 'error' },
  on_leave: { label: 'On leave', short: 'L', tone: 'info' },
  half_day: { label: 'Half-day', short: 'H', tone: 'warning' },
};

export const LEAVE_STATUS_META: Record<LeaveStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: 'Pending', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'error' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export const DEVICE_STATUS_META: Record<DeviceConnectivity, { label: string; tone: BadgeTone }> = {
  connected: { label: 'Connected', tone: 'success' },
  disconnected: { label: 'Disconnected', tone: 'error' },
  synchronising: { label: 'Synchronising', tone: 'info' },
  error: { label: 'Error', tone: 'error' },
  demo_simulation: { label: 'Demo simulation', tone: 'accent' },
};
