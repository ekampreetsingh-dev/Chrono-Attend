export type UserRole = 'admin' | 'teacher';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export type ThemePreference = 'light' | 'dark' | 'system';

export type EffectsMode = 'auto' | 'full' | 'lite';

export type TeacherAttendanceStatus =
  | 'present'
  | 'absent'
  | 'late'
  | 'half_day'
  | 'on_leave'
  | 'holiday'
  | 'weekly_off'
  | 'incomplete_punch';

export type StudentAttendanceStatus =
  | 'present'
  | 'absent'
  | 'on_leave'
  | 'half_day';

export type LeaveCategory = 'casual' | 'sick' | 'earned' | 'maternity' | 'duty' | 'emergency';

export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export type DeviceProtocol =
  | 'vendor_api'
  | 'http_webhook'
  | 'local_gateway'
  | 'vendor_sdk'
  | 'csv_import'
  | 'demo_simulation';

export type DeviceConnectivity =
  | 'connected'
  | 'disconnected'
  | 'synchronising'
  | 'error'
  | 'demo_simulation';

export type DeviceHardwareType =
  | 'fingerprint_terminal'
  | 'rfid_reader'
  | 'face_recognition'
  | 'hybrid_biometric'
  | 'gateway_bridge';

export type PunchDirection = 'in' | 'out' | 'auto';

export type PunchVerificationMethod = 'fingerprint' | 'rfid' | 'face' | 'pin' | 'manual_import' | 'simulated';

export type RouteId =
  | 'overview'
  | 'teacher-attendance'
  | 'student-attendance'
  | 'attendance-management'
  | 'biometric-devices'
  | 'leave-management'
  | 'teachers'
  | 'students'
  | 'classes'
  | 'reports'
  | 'notifications'
  | 'audit-logs'
  | 'settings'
  | 'my-attendance'
  | 'my-classes'
  | 'mark-attendance'
  | 'attendance-history'
  | 'my-leaves'
  | 'profile';

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  approvalStatus: ApprovalStatus;
  phone?: string;
  avatarInitials: string;
  teacherId?: string;
  createdAt: string;
}

export interface Teacher {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  joinDate: string;
  shiftStart: string; // HH:mm
  shiftEnd: string;   // HH:mm
  deviceUserId?: string;
  status: 'active' | 'inactive';
  approvalStatus: ApprovalStatus;
}

export interface Student {
  id: string;
  admissionNo: string;
  rollNo: number;
  fullName: string;
  classId: string;
  sectionId: string;
  guardianName: string;
  guardianPhone: string;
  status: 'active' | 'transferred';
}

export interface SchoolClass {
  id: string;
  name: string;
  gradeLevel: number;
  department: string;
}

export interface Section {
  id: string;
  classId: string;
  name: string;
  room: string;
  capacity: number;
}

export interface ClassAssignment {
  id: string;
  teacherId: string;
  classId: string;
  sectionId: string;
  subject: string;
  isClassTeacher: boolean;
  canMarkAttendance: boolean;
}

export interface TeacherAttendanceRecord {
  id: string;
  teacherId: string;
  date: string; // YYYY-MM-DD
  status: TeacherAttendanceStatus;
  checkIn?: string;  // HH:mm
  checkOut?: string; // HH:mm
  source: 'biometric' | 'manual' | 'leave' | 'system';
  deviceId?: string;
  lateMinutes: number;
  remarks?: string;
  correctedBy?: string;
  correctedAt?: string;
  version: number;
  updatedAt: string;
}

export interface StudentAttendanceSubmission {
  id: string;
  classId: string;
  sectionId: string;
  date: string; // YYYY-MM-DD
  submittedByTeacherId: string;
  submittedAt: string;
  updatedAt: string;
  locked: boolean;
  version: number;
  totalStudents: number;
  presentCount: number;
  absentCount: number;
  leaveCount: number;
  halfDayCount: number;
  notes?: string;
}

export interface StudentAttendanceEntry {
  id: string;
  submissionId: string;
  studentId: string;
  classId: string;
  sectionId: string;
  date: string;
  status: StudentAttendanceStatus;
  markedByTeacherId: string;
  remarks?: string;
  updatedAt: string;
}

export interface AttendanceCorrection {
  id: string;
  entityType: 'teacher_attendance' | 'student_attendance';
  entityId: string;
  subjectName: string;
  date: string;
  previousStatus: string;
  newStatus: string;
  reason: string;
  requestedBy: string;
  approvedBy?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface AttendanceEvent {
  id: string;
  idempotencyKey: string;
  deviceId: string;
  deviceUserId: string;
  matchedTeacherId?: string;
  eventTimeUtc: string;
  localDate: string; // YYYY-MM-DD
  localTime: string; // HH:mm:ss
  direction: PunchDirection;
  verificationMethod: PunchVerificationMethod;
  isDuplicate: boolean;
  isUnmatched: boolean;
  clockSkewSeconds: number;
  processingNote: string;
  receivedAt: string;
}

export interface BiometricDevice {
  id: string;
  name: string;
  serialNumber: string;
  location: string;
  hardwareType: DeviceHardwareType;
  protocol: DeviceProtocol;
  endpointUrl?: string;
  connectivity: DeviceConnectivity;
  timezone: string;
  clockOffsetSeconds: number;
  lastSyncAt?: string;
  totalEventsReceived: number;
  unmatchedCount: number;
  errorMessage?: string;
  isDemoSimulated: boolean;
}

export interface LeaveApplication {
  id: string;
  teacherId: string;
  category: LeaveCategory;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  adminRemarks?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  recipientRole: 'all' | UserRole;
  recipientUserId?: string;
  category: 'attendance' | 'leave' | 'device' | 'approval' | 'system';
  severity: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  details?: string;
  createdAt: string;
}

export interface SchoolSettings {
  schoolName: string;
  schoolCode: string;
  schoolLogoUrl?: string;
  academicYear: string;
  timezone: string;
  workStartTime: string; // HH:mm
  workEndTime: string;   // HH:mm
  graceMinutes: number;
  halfDayThresholdMinutes: number;
  duplicatePunchWindowMinutes: number;
  weeklyOffDays: number[]; // 0=Sun..6=Sat
  holidays: Array<{ date: string; name: string }>;
  allowHalfDayStudentAttendance: boolean;
  lockSubmittedAfterHours: number;
  biometricAutoSyncMinutes: number;
  dataRetentionDays: number;
}

export interface DemoDatabase {
  schemaVersion: number;
  seedDate: string;
  profiles: Profile[];
  teachers: Teacher[];
  students: Student[];
  classes: SchoolClass[];
  sections: Section[];
  classAssignments: ClassAssignment[];
  teacherAttendance: TeacherAttendanceRecord[];
  studentSubmissions: StudentAttendanceSubmission[];
  studentEntries: StudentAttendanceEntry[];
  corrections: AttendanceCorrection[];
  devices: BiometricDevice[];
  attendanceEvents: AttendanceEvent[];
  leaves: LeaveApplication[];
  notifications: AppNotification[];
  auditLogs: AuditLogEntry[];
  settings: SchoolSettings;
}
