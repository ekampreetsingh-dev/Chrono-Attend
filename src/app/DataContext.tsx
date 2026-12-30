import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type {
  AttendanceEvent,
  BiometricDevice,
  ClassAssignment,
  DemoDatabase,
  LeaveApplication,
  LeaveCategory,
  LeaveStatus,
  Profile,
  PunchDirection,
  PunchVerificationMethod,
  SchoolSettings,
  Student,
  StudentAttendanceStatus,
  Teacher,
  TeacherAttendanceStatus,
  UserRole,
} from '../types/domain';
import { loadDemoDatabase, resetDemoDatabase, saveDemoDatabase, isSupabaseConfigured } from '../data/demoStore';
import { parseBiometricCsvLog } from '../data/biometricAdapters';
import { daysBetweenInclusive, processIncomingPunch, resolveTeacherDailyStatus } from '../lib/attendanceEngine';
import { getInitials } from '../lib/format';

interface ActorInfo {
  name: string;
  role: UserRole;
}

interface DataContextValue {
  db: DemoDatabase;
  providerMode: 'demo' | 'supabase';
  resetDemo: () => void;

  // Teacher Attendance
  correctTeacherAttendance: (
    params: {
      teacherId: string;
      date: string;
      status: TeacherAttendanceStatus;
      checkIn?: string;
      checkOut?: string;
      reason: string;
    },
    actor: ActorInfo,
  ) => void;

  // Student Attendance
  submitStudentAttendance: (
    params: {
      classId: string;
      sectionId: string;
      date: string;
      entries: Array<{ studentId: string; status: StudentAttendanceStatus; remarks?: string }>;
      notes?: string;
      overwriteReason?: string;
    },
    actor: ActorInfo & { teacherId?: string },
  ) => { ok: boolean; message: string };

  // Leave Management
  submitLeaveApplication: (
    params: {
      teacherId: string;
      category: LeaveCategory;
      startDate: string;
      endDate: string;
      reason: string;
    },
    actor: ActorInfo,
  ) => LeaveApplication;

  reviewLeaveApplication: (
    params: {
      leaveId: string;
      decision: Extract<LeaveStatus, 'approved' | 'rejected'>;
      adminRemarks: string;
    },
    actor: ActorInfo,
  ) => void;

  // Biometric Devices & Events
  registerDevice: (
    device: Omit<BiometricDevice, 'id' | 'totalEventsReceived' | 'unmatchedCount' | 'connectivity' | 'clockOffsetSeconds' | 'isDemoSimulated'>,
    actor: ActorInfo,
  ) => BiometricDevice;

  updateDeviceStatus: (
    deviceId: string,
    connectivity: BiometricDevice['connectivity'],
    errorMessage?: string,
    actor?: ActorInfo,
  ) => void;

  mapDeviceUserToTeacher: (teacherId: string, deviceUserId: string, actor: ActorInfo) => void;

  ingestPunch: (
    params: {
      deviceId: string;
      deviceUserId: string;
      eventTimeUtc: string;
      direction?: PunchDirection;
      verificationMethod?: PunchVerificationMethod;
      clockSkewSeconds?: number;
    },
    actor: ActorInfo,
  ) => AttendanceEvent;

  importBiometricCsv: (
    deviceId: string,
    csvText: string,
    actor: ActorInfo,
  ) => { imported: number; duplicates: number; unmatched: number };

  // Directory Management
  addTeacher: (
    input: Omit<Teacher, 'id' | 'employeeCode' | 'joinDate' | 'status' | 'approvalStatus'>,
    actor: ActorInfo,
  ) => Teacher;

  setTeacherApproval: (teacherId: string, status: Teacher['approvalStatus'], actor: ActorInfo) => void;

  addStudent: (
    input: Omit<Student, 'id' | 'status'>,
    actor: ActorInfo,
  ) => Student;

  assignTeacherToSection: (
    input: Omit<ClassAssignment, 'id'>,
    actor: ActorInfo,
  ) => void;

  // Notifications & Settings
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (role: UserRole) => void;
  updateSettings: (partial: Partial<SchoolSettings>, actor: ActorInfo) => void;
  updateProfileLocal: (profileId: string, partial: Partial<Pick<Profile, 'fullName' | 'phone'>>) => void;
}

const DataContext = createContext<DataContextValue | null>(null);

function appendAudit(
  db: DemoDatabase,
  actor: ActorInfo,
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
  details?: string,
): DemoDatabase['auditLogs'] {
  return [
    {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actorName: actor.name,
      actorRole: actor.role,
      action,
      entityType,
      entityId,
      summary,
      details,
      createdAt: new Date().toISOString(),
    },
    ...db.auditLogs,
  ].slice(0, 250);
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DemoDatabase>(() => loadDemoDatabase());
  const providerMode: 'demo' | 'supabase' = isSupabaseConfigured() ? 'supabase' : 'demo';

  useEffect(() => {
    saveDemoDatabase(db);
  }, [db]);

  const mutate = useCallback((updater: (prev: DemoDatabase) => DemoDatabase) => {
    setDb((prev) => updater(prev));
  }, []);

  const resetDemo = useCallback(() => {
    setDb(resetDemoDatabase());
  }, []);

  const correctTeacherAttendance = useCallback(
    (
      params: {
        teacherId: string;
        date: string;
        status: TeacherAttendanceStatus;
        checkIn?: string;
        checkOut?: string;
        reason: string;
      },
      actor: ActorInfo,
    ) => {
      mutate((prev) => {
        const teacher = prev.teachers.find((t) => t.id === params.teacherId);
        const idx = prev.teacherAttendance.findIndex(
          (r) => r.teacherId === params.teacherId && r.date === params.date,
        );
        const now = new Date().toISOString();
        const prevRec = idx >= 0 ? prev.teacherAttendance[idx] : undefined;
        const resolved = resolveTeacherDailyStatus({
          date: params.date,
          checkIn: params.checkIn || undefined,
          checkOut: params.checkOut || undefined,
          isOnApprovedLeave: params.status === 'on_leave',
          shiftStart: teacher?.shiftStart ?? prev.settings.workStartTime,
          settings: prev.settings,
        });

        const nextRec = {
          id: prevRec?.id ?? `ta-${params.teacherId}-${params.date}`,
          teacherId: params.teacherId,
          date: params.date,
          status: params.status,
          checkIn: params.checkIn || undefined,
          checkOut: params.checkOut || undefined,
          source: 'manual' as const,
          deviceId: prevRec?.deviceId,
          lateMinutes: params.status === 'late' ? Math.max(resolved.lateMinutes, 1) : resolved.lateMinutes,
          remarks: params.reason,
          correctedBy: actor.name,
          correctedAt: now,
          version: (prevRec?.version ?? 0) + 1,
          updatedAt: now,
        };

        const nextAttendance = [...prev.teacherAttendance];
        if (idx >= 0) nextAttendance[idx] = nextRec;
        else nextAttendance.push(nextRec);

        const correction = {
          id: `corr-${Date.now()}`,
          entityType: 'teacher_attendance' as const,
          entityId: nextRec.id,
          subjectName: teacher?.fullName ?? params.teacherId,
          date: params.date,
          previousStatus: prevRec?.status ?? 'unmarked',
          newStatus: params.status,
          reason: params.reason,
          requestedBy: actor.name,
          approvedBy: actor.name,
          status: 'approved' as const,
          createdAt: now,
        };

        return {
          ...prev,
          teacherAttendance: nextAttendance,
          corrections: [correction, ...prev.corrections],
          auditLogs: appendAudit(
            prev,
            actor,
            'TEACHER_ATTENDANCE_CORRECTED',
            'teacher_attendance',
            nextRec.id,
            `Updated ${teacher?.fullName ?? 'teacher'} (${params.date}): ${prevRec?.status ?? 'unmarked'} → ${params.status}`,
            params.reason,
          ),
        };
      });
    },
    [mutate],
  );

  const submitStudentAttendance = useCallback(
    (
      params: {
        classId: string;
        sectionId: string;
        date: string;
        entries: Array<{ studentId: string; status: StudentAttendanceStatus; remarks?: string }>;
        notes?: string;
        overwriteReason?: string;
      },
      actor: ActorInfo & { teacherId?: string },
    ) => {
      let result = { ok: true, message: 'Attendance submitted.' };
      mutate((prev) => {
        const cls = prev.classes.find((c) => c.id === params.classId);
        const sec = prev.sections.find((s) => s.id === params.sectionId);
        const existingIdx = prev.studentSubmissions.findIndex(
          (s) => s.sectionId === params.sectionId && s.date === params.date,
        );
        const existing = existingIdx >= 0 ? prev.studentSubmissions[existingIdx] : undefined;
        const now = new Date().toISOString();
        const subId = existing?.id ?? `sub-${params.sectionId}-${params.date}`;

        let presentCount = 0;
        let absentCount = 0;
        let leaveCount = 0;
        let halfDayCount = 0;
        params.entries.forEach((e) => {
          if (e.status === 'present') presentCount += 1;
          else if (e.status === 'absent') absentCount += 1;
          else if (e.status === 'on_leave') leaveCount += 1;
          else halfDayCount += 1;
        });

        const nextSub = {
          id: subId,
          classId: params.classId,
          sectionId: params.sectionId,
          date: params.date,
          submittedByTeacherId: actor.teacherId ?? 'admin',
          submittedAt: existing?.submittedAt ?? now,
          updatedAt: now,
          locked: false,
          version: (existing?.version ?? 0) + 1,
          totalStudents: params.entries.length,
          presentCount,
          absentCount,
          leaveCount,
          halfDayCount,
          notes: params.notes,
        };

        const nextSubs = [...prev.studentSubmissions];
        if (existingIdx >= 0) nextSubs[existingIdx] = nextSub;
        else nextSubs.unshift(nextSub);

        const keptEntries = prev.studentEntries.filter(
          (e) => !(e.sectionId === params.sectionId && e.date === params.date),
        );
        const newEntries = params.entries.map((e) => ({
          id: `se-${params.sectionId}-${e.studentId}-${params.date}`,
          submissionId: subId,
          studentId: e.studentId,
          classId: params.classId,
          sectionId: params.sectionId,
          date: params.date,
          status: e.status,
          markedByTeacherId: actor.teacherId ?? 'admin',
          remarks: e.remarks,
          updatedAt: now,
        }));

        const corrections = existing && params.overwriteReason
          ? [
              {
                id: `corr-${Date.now()}`,
                entityType: 'student_attendance' as const,
                entityId: subId,
                subjectName: `${cls?.name ?? ''} ${sec?.name ?? ''}`.trim(),
                date: params.date,
                previousStatus: `v${existing.version} (${existing.presentCount}P/${existing.absentCount}A)`,
                newStatus: `v${nextSub.version} (${presentCount}P/${absentCount}A)`,
                reason: params.overwriteReason,
                requestedBy: actor.name,
                approvedBy: actor.name,
                status: 'approved' as const,
                createdAt: now,
              },
              ...prev.corrections,
            ]
          : prev.corrections;

        result = {
          ok: true,
          message: existing
            ? `Updated ${cls?.name ?? ''} ${sec?.name ?? ''} attendance (v${nextSub.version}).`
            : `Submitted ${cls?.name ?? ''} ${sec?.name ?? ''} attendance.`,
        };

        return {
          ...prev,
          studentSubmissions: nextSubs,
          studentEntries: [...keptEntries, ...newEntries],
          corrections,
          notifications: [
            {
              id: `n-${Date.now()}`,
              recipientRole: 'admin' as const,
              category: 'attendance' as const,
              severity: 'success' as const,
              title: `${cls?.name ?? 'Class'} ${sec?.name ?? ''} attendance ${existing ? 'updated' : 'submitted'}`,
              message: `${actor.name}: ${presentCount} present, ${absentCount} absent, ${leaveCount} leave (${params.date}).`,
              read: false,
              createdAt: now,
            },
            ...prev.notifications,
          ],
          auditLogs: appendAudit(
            prev,
            actor,
            existing ? 'STUDENT_ATTENDANCE_UPDATED' : 'STUDENT_ATTENDANCE_SUBMITTED',
            'student_submission',
            subId,
            `${existing ? 'Updated' : 'Submitted'} ${cls?.name ?? ''} ${sec?.name ?? ''} (${params.date})`,
            `P:${presentCount} A:${absentCount} L:${leaveCount} H:${halfDayCount}${params.overwriteReason ? ` — ${params.overwriteReason}` : ''}`,
          ),
        };
      });
      return result;
    },
    [mutate],
  );

  const submitLeaveApplication = useCallback(
    (
      params: {
        teacherId: string;
        category: LeaveCategory;
        startDate: string;
        endDate: string;
        reason: string;
      },
      actor: ActorInfo,
    ) => {
      const now = new Date().toISOString();
      const created: LeaveApplication = {
        id: `lv-${Date.now()}`,
        teacherId: params.teacherId,
        category: params.category,
        startDate: params.startDate,
        endDate: params.endDate,
        days: Math.max(1, daysBetweenInclusive(params.startDate, params.endDate)),
        reason: params.reason,
        status: 'pending',
        createdAt: now,
      };
      mutate((prev) => {
        const teacher = prev.teachers.find((t) => t.id === params.teacherId);
        return {
          ...prev,
          leaves: [created, ...prev.leaves],
          notifications: [
            {
              id: `n-${Date.now()}`,
              recipientRole: 'admin',
              category: 'leave',
              severity: 'warning',
              title: `Leave request: ${teacher?.fullName ?? actor.name}`,
              message: `${params.category.toUpperCase()} (${created.days}d) from ${params.startDate} to ${params.endDate}.`,
              read: false,
              createdAt: now,
            },
            ...prev.notifications,
          ],
          auditLogs: appendAudit(
            prev,
            actor,
            'LEAVE_APPLIED',
            'leave_application',
            created.id,
            `Applied for ${created.days}-day ${params.category} leave`,
            params.reason,
          ),
        };
      });
      return created;
    },
    [mutate],
  );

  const reviewLeaveApplication = useCallback(
    (
      params: {
        leaveId: string;
        decision: Extract<LeaveStatus, 'approved' | 'rejected'>;
        adminRemarks: string;
      },
      actor: ActorInfo,
    ) => {
      mutate((prev) => {
        const leave = prev.leaves.find((l) => l.id === params.leaveId);
        if (!leave) return prev;
        const teacher = prev.teachers.find((t) => t.id === leave.teacherId);
        const now = new Date().toISOString();

        const nextLeaves = prev.leaves.map((l) =>
          l.id === params.leaveId
            ? {
                ...l,
                status: params.decision,
                adminRemarks: params.adminRemarks,
                reviewedBy: actor.name,
                reviewedAt: now,
              }
            : l,
        );

        let nextTeacherAttendance = [...prev.teacherAttendance];
        if (params.decision === 'approved') {
          const start = Date.parse(`${leave.startDate}T12:00:00Z`);
          const end = Date.parse(`${leave.endDate}T12:00:00Z`);
          for (let ts = start; ts <= end; ts += 86_400_000) {
            const iso = new Date(ts).toISOString().slice(0, 10);
            const idx = nextTeacherAttendance.findIndex(
              (r) => r.teacherId === leave.teacherId && r.date === iso,
            );
            const rec = {
              id: idx >= 0 ? nextTeacherAttendance[idx].id : `ta-${leave.teacherId}-${iso}`,
              teacherId: leave.teacherId,
              date: iso,
              status: 'on_leave' as const,
              source: 'leave' as const,
              lateMinutes: 0,
              remarks: `Approved ${leave.category} leave`,
              version: (idx >= 0 ? nextTeacherAttendance[idx].version : 0) + 1,
              updatedAt: now,
            };
            if (idx >= 0) nextTeacherAttendance[idx] = rec;
            else nextTeacherAttendance.push(rec);
          }
        }

        return {
          ...prev,
          leaves: nextLeaves,
          teacherAttendance: nextTeacherAttendance,
          notifications: [
            {
              id: `n-${Date.now()}`,
              recipientRole: 'teacher',
              category: 'leave',
              severity: params.decision === 'approved' ? 'success' : 'error',
              title: `Leave ${params.decision} (${leave.startDate})`,
              message: params.adminRemarks || `Your ${leave.category} leave request was ${params.decision}.`,
              read: false,
              createdAt: now,
            },
            ...prev.notifications,
          ],
          auditLogs: appendAudit(
            prev,
            actor,
            params.decision === 'approved' ? 'LEAVE_APPROVED' : 'LEAVE_REJECTED',
            'leave_application',
            leave.id,
            `${params.decision === 'approved' ? 'Approved' : 'Rejected'} leave for ${teacher?.fullName ?? leave.teacherId}`,
            params.adminRemarks,
          ),
        };
      });
    },
    [mutate],
  );

  const registerDevice = useCallback(
    (
      input: Omit<BiometricDevice, 'id' | 'totalEventsReceived' | 'unmatchedCount' | 'connectivity' | 'clockOffsetSeconds' | 'isDemoSimulated'>,
      actor: ActorInfo,
    ) => {
      const created: BiometricDevice = {
        ...input,
        id: `dev-${Date.now()}`,
        connectivity: input.protocol === 'demo_simulation' ? 'demo_simulation' : 'disconnected',
        clockOffsetSeconds: 0,
        totalEventsReceived: 0,
        unmatchedCount: 0,
        isDemoSimulated: true,
      };
      mutate((prev) => ({
        ...prev,
        devices: [created, ...prev.devices],
        auditLogs: appendAudit(
          prev,
          actor,
          'DEVICE_REGISTERED',
          'biometric_device',
          created.id,
          `Registered device ${created.name} (${created.serialNumber})`,
          `Protocol: ${created.protocol}, Location: ${created.location}`,
        ),
      }));
      return created;
    },
    [mutate],
  );

  const updateDeviceStatus = useCallback(
    (deviceId: string, connectivity: BiometricDevice['connectivity'], errorMessage?: string, actor?: ActorInfo) => {
      mutate((prev) => {
        const device = prev.devices.find((d) => d.id === deviceId);
        if (!device) return prev;
        const nextDevices = prev.devices.map((d) =>
          d.id === deviceId
            ? {
                ...d,
                connectivity,
                errorMessage: connectivity === 'error' ? errorMessage ?? d.errorMessage : undefined,
                lastSyncAt: connectivity === 'connected' || connectivity === 'demo_simulation' ? new Date().toISOString() : d.lastSyncAt,
              }
            : d,
        );
        return {
          ...prev,
          devices: nextDevices,
          auditLogs: actor
            ? appendAudit(
                prev,
                actor,
                'DEVICE_STATUS_CHANGED',
                'biometric_device',
                deviceId,
                `${device.name} status set to ${connectivity}`,
                errorMessage,
              )
            : prev.auditLogs,
        };
      });
    },
    [mutate],
  );

  const mapDeviceUserToTeacher = useCallback(
    (teacherId: string, deviceUserId: string, actor: ActorInfo) => {
      mutate((prev) => {
        const teacher = prev.teachers.find((t) => t.id === teacherId);
        return {
          ...prev,
          teachers: prev.teachers.map((t) =>
            t.id === teacherId ? { ...t, deviceUserId: deviceUserId.trim() || undefined } : t,
          ),
          auditLogs: appendAudit(
            prev,
            actor,
            'DEVICE_USER_MAPPED',
            'teacher',
            teacherId,
            `Mapped device ID "${deviceUserId}" to ${teacher?.fullName ?? teacherId}`,
          ),
        };
      });
    },
    [mutate],
  );

  const ingestPunch = useCallback(
    (
      params: {
        deviceId: string;
        deviceUserId: string;
        eventTimeUtc: string;
        direction?: PunchDirection;
        verificationMethod?: PunchVerificationMethod;
        clockSkewSeconds?: number;
      },
      actor: ActorInfo,
    ) => {
      let emitted!: AttendanceEvent;
      mutate((prev) => {
        const device = prev.devices.find((d) => d.id === params.deviceId) ?? prev.devices[0];
        const dateGuess = params.eventTimeUtc.slice(0, 10);
        const approvedLeaveIds = new Set(
          prev.leaves
            .filter((l) => l.status === 'approved' && l.startDate <= dateGuess && l.endDate >= dateGuess)
            .map((l) => l.teacherId),
        );
        const { event, updatedRecord } = processIncomingPunch({
          input: {
            device,
            deviceUserId: params.deviceUserId,
            eventTimeUtc: params.eventTimeUtc,
            direction: params.direction,
            verificationMethod: params.verificationMethod,
            clockSkewSeconds: params.clockSkewSeconds,
          },
          teachers: prev.teachers,
          existingEvents: prev.attendanceEvents,
          existingRecords: prev.teacherAttendance,
          approvedLeaveTeacherIdsOnDate: approvedLeaveIds,
          settings: prev.settings,
        });
        emitted = event;

        const nextRecords = [...prev.teacherAttendance];
        if (updatedRecord) {
          const idx = nextRecords.findIndex(
            (r) => r.teacherId === updatedRecord.teacherId && r.date === updatedRecord.date,
          );
          if (idx >= 0) nextRecords[idx] = updatedRecord;
          else nextRecords.push(updatedRecord);
        }

        const nextDevices = prev.devices.map((d) =>
          d.id === device.id
            ? {
                ...d,
                totalEventsReceived: d.totalEventsReceived + 1,
                unmatchedCount: d.unmatchedCount + (event.isUnmatched ? 1 : 0),
                lastSyncAt: new Date().toISOString(),
              }
            : d,
        );

        return {
          ...prev,
          devices: nextDevices,
          attendanceEvents: [event, ...prev.attendanceEvents].slice(0, 300),
          teacherAttendance: nextRecords,
          auditLogs: appendAudit(
            prev,
            actor,
            event.isDuplicate
              ? 'BIOMETRIC_DUPLICATE_IGNORED'
              : event.isUnmatched
                ? 'BIOMETRIC_UNMATCHED_ID'
                : 'BIOMETRIC_PUNCH_INGESTED',
            'attendance_event',
            event.id,
            `Punch ${event.deviceUserId} on ${device.name}`,
            event.processingNote,
          ),
        };
      });
      return emitted;
    },
    [mutate],
  );

  const importBiometricCsv = useCallback(
    (deviceId: string, csvText: string, actor: ActorInfo) => {
      const payloads = parseBiometricCsvLog(csvText);
      let imported = 0;
      let duplicates = 0;
      let unmatched = 0;

      mutate((prev) => {
        const device = prev.devices.find((d) => d.id === deviceId) ?? prev.devices[0];
        let events = [...prev.attendanceEvents];
        let records = [...prev.teacherAttendance];

        for (const p of payloads) {
          const dateGuess = p.eventTimeUtc.slice(0, 10);
          const approvedLeaveIds = new Set(
            prev.leaves
              .filter((l) => l.status === 'approved' && l.startDate <= dateGuess && l.endDate >= dateGuess)
              .map((l) => l.teacherId),
          );
          const { event, updatedRecord } = processIncomingPunch({
            input: {
              device,
              deviceUserId: p.deviceUserId,
              eventTimeUtc: p.eventTimeUtc,
              direction: p.direction,
              verificationMethod: p.verificationMethod,
            },
            teachers: prev.teachers,
            existingEvents: events,
            existingRecords: records,
            approvedLeaveTeacherIdsOnDate: approvedLeaveIds,
            settings: prev.settings,
          });
          events = [event, ...events];
          if (event.isDuplicate) duplicates += 1;
          else if (event.isUnmatched) unmatched += 1;
          else imported += 1;

          if (updatedRecord) {
            const idx = records.findIndex(
              (r) => r.teacherId === updatedRecord.teacherId && r.date === updatedRecord.date,
            );
            if (idx >= 0) records[idx] = updatedRecord;
            else records.push(updatedRecord);
          }
        }

        const nextDevices = prev.devices.map((d) =>
          d.id === device.id
            ? {
                ...d,
                totalEventsReceived: d.totalEventsReceived + payloads.length,
                unmatchedCount: d.unmatchedCount + unmatched,
                lastSyncAt: new Date().toISOString(),
              }
            : d,
        );

        return {
          ...prev,
          devices: nextDevices,
          attendanceEvents: events.slice(0, 300),
          teacherAttendance: records,
          auditLogs: appendAudit(
            prev,
            actor,
            'BIOMETRIC_CSV_IMPORTED',
            'biometric_device',
            device.id,
            `Imported CSV log into ${device.name}`,
            `Matched: ${imported}, Duplicates: ${duplicates}, Unmatched: ${unmatched}`,
          ),
        };
      });

      return { imported, duplicates, unmatched };
    },
    [mutate],
  );

  const addTeacher = useCallback(
    (
      input: Omit<Teacher, 'id' | 'employeeCode' | 'joinDate' | 'status' | 'approvalStatus'>,
      actor: ActorInfo,
    ) => {
      const nextNum = 101 + db.teachers.length;
      const created: Teacher = {
        ...input,
        id: `t-${Date.now()}`,
        employeeCode: `TCH-${nextNum}`,
        joinDate: new Date().toISOString().slice(0, 10),
        status: 'active',
        approvalStatus: actor.role === 'admin' ? 'approved' : 'pending',
      };
      mutate((prev) => ({
        ...prev,
        teachers: [...prev.teachers, created],
        auditLogs: appendAudit(
          prev,
          actor,
          'TEACHER_CREATED',
          'teacher',
          created.id,
          `Added teacher ${created.fullName} (${created.employeeCode})`,
          `Department: ${created.department}`,
        ),
      }));
      return created;
    },
    [db.teachers.length, mutate],
  );

  const setTeacherApproval = useCallback(
    (teacherId: string, status: Teacher['approvalStatus'], actor: ActorInfo) => {
      mutate((prev) => {
        const teacher = prev.teachers.find((t) => t.id === teacherId);
        return {
          ...prev,
          teachers: prev.teachers.map((t) =>
            t.id === teacherId ? { ...t, approvalStatus: status } : t,
          ),
          auditLogs: appendAudit(
            prev,
            actor,
            'TEACHER_APPROVAL_UPDATED',
            'teacher',
            teacherId,
            `Set ${teacher?.fullName ?? teacherId} approval status to ${status}`,
          ),
        };
      });
    },
    [mutate],
  );

  const addStudent = useCallback(
    (input: Omit<Student, 'id' | 'status'>, actor: ActorInfo) => {
      const created: Student = {
        ...input,
        id: `stu-${Date.now()}`,
        status: 'active',
      };
      mutate((prev) => ({
        ...prev,
        students: [...prev.students, created],
        auditLogs: appendAudit(
          prev,
          actor,
          'STUDENT_ENROLLED',
          'student',
          created.id,
          `Enrolled student ${created.fullName} (${created.admissionNo})`,
        ),
      }));
      return created;
    },
    [mutate],
  );

  const assignTeacherToSection = useCallback(
    (input: Omit<ClassAssignment, 'id'>, actor: ActorInfo) => {
      mutate((prev) => {
        const teacher = prev.teachers.find((t) => t.id === input.teacherId);
        const sec = prev.sections.find((s) => s.id === input.sectionId);
        return {
          ...prev,
          classAssignments: [
            ...prev.classAssignments,
            { ...input, id: `ca-${Date.now()}` },
          ],
          auditLogs: appendAudit(
            prev,
            actor,
            'CLASS_ASSIGNED',
            'class_assignment',
            input.sectionId,
            `Assigned ${teacher?.fullName ?? input.teacherId} to section ${sec?.name ?? input.sectionId}`,
            input.isClassTeacher ? 'Role: Class Teacher' : 'Role: Subject Teacher',
          ),
        };
      });
    },
    [mutate],
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }));
    },
    [mutate],
  );

  const markAllNotificationsRead = useCallback(
    (role: UserRole) => {
      mutate((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.recipientRole === 'all' || n.recipientRole === role ? { ...n, read: true } : n,
        ),
      }));
    },
    [mutate],
  );

  const updateSettings = useCallback(
    (partial: Partial<SchoolSettings>, actor: ActorInfo) => {
      mutate((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...partial },
        auditLogs: appendAudit(
          prev,
          actor,
          'SETTINGS_UPDATED',
          'school_settings',
          prev.settings.schoolCode,
          'Updated school attendance configuration',
          Object.keys(partial).join(', '),
        ),
      }));
    },
    [mutate],
  );

  const updateProfileLocal = useCallback(
    (profileId: string, partial: Partial<Pick<Profile, 'fullName' | 'phone'>>) => {
      mutate((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) =>
          p.id === profileId
            ? {
                ...p,
                ...partial,
                avatarInitials: partial.fullName ? getInitials(partial.fullName) : p.avatarInitials,
              }
            : p,
        ),
      }));
    },
    [mutate],
  );

  return (
    <DataContext.Provider
      value={{
        db,
        providerMode,
        resetDemo,
        correctTeacherAttendance,
        submitStudentAttendance,
        submitLeaveApplication,
        reviewLeaveApplication,
        registerDevice,
        updateDeviceStatus,
        mapDeviceUserToTeacher,
        ingestPunch,
        importBiometricCsv,
        addTeacher,
        setTeacherApproval,
        addStudent,
        assignTeacherToSection,
        markNotificationRead,
        markAllNotificationsRead,
        updateSettings,
        updateProfileLocal,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
