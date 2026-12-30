import type {
  AttendanceEvent,
  BiometricDevice,
  PunchDirection,
  PunchVerificationMethod,
  SchoolSettings,
  Teacher,
  TeacherAttendanceRecord,
  TeacherAttendanceStatus,
} from '../types/domain';

export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((part) => Number.parseInt(part, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function formatMinutesToTime(totalMinutes: number): string {
  const clamped = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function buildIdempotencyKey(
  deviceId: string,
  deviceUserId: string,
  eventTimeUtc: string,
): string {
  const minuteBucket = eventTimeUtc.slice(0, 16); // YYYY-MM-DDTHH:mm
  return `${deviceId}::${deviceUserId.trim().toUpperCase()}::${minuteBucket}`;
}

export function evaluateDuplicatePunch(
  existingEvents: AttendanceEvent[],
  deviceId: string,
  deviceUserId: string,
  eventTimeUtc: string,
  duplicateWindowMinutes: number,
  crossDevice = false,
): boolean {
  const candidateMs = Date.parse(eventTimeUtc);
  if (Number.isNaN(candidateMs)) return false;
  const windowMs = Math.max(1, duplicateWindowMinutes) * 60_000;
  const normalizedUser = deviceUserId.trim().toUpperCase();

  return existingEvents.some((ev) => {
    if (!crossDevice && ev.deviceId !== deviceId) return false;
    if (ev.deviceUserId.trim().toUpperCase() !== normalizedUser) return false;
    const evMs = Date.parse(ev.eventTimeUtc);
    if (Number.isNaN(evMs)) return false;
    return Math.abs(candidateMs - evMs) < windowMs;
  });
}

export function resolveTeacherDailyStatus(params: {
  date: string;
  checkIn?: string;
  checkOut?: string;
  isOnApprovedLeave: boolean;
  shiftStart: string;
  settings: SchoolSettings;
}): { status: TeacherAttendanceStatus; lateMinutes: number } {
  const { date, checkIn, checkOut, isOnApprovedLeave, shiftStart, settings } = params;

  if (settings.holidays.some((h) => h.date === date)) {
    return { status: 'holiday', lateMinutes: 0 };
  }

  const dayOfWeek = new Date(`${date}T12:00:00Z`).getUTCDay();
  if (settings.weeklyOffDays.includes(dayOfWeek)) {
    return { status: 'weekly_off', lateMinutes: 0 };
  }

  if (isOnApprovedLeave) {
    return { status: 'on_leave', lateMinutes: 0 };
  }

  if (!checkIn && !checkOut) {
    return { status: 'absent', lateMinutes: 0 };
  }

  if ((checkIn && !checkOut) || (!checkIn && checkOut)) {
    const startMin = parseTimeToMinutes(shiftStart || settings.workStartTime);
    const inMin = checkIn ? parseTimeToMinutes(checkIn) : startMin;
    const lateMinutes = Math.max(0, inMin - startMin - settings.graceMinutes);
    return { status: 'incomplete_punch', lateMinutes };
  }

  const startMin = parseTimeToMinutes(shiftStart || settings.workStartTime);
  const inMin = parseTimeToMinutes(checkIn!);
  const outMin = parseTimeToMinutes(checkOut!);
  if (outMin < inMin) {
    const lateMinutes = Math.max(0, inMin - startMin - settings.graceMinutes);
    return { status: 'incomplete_punch', lateMinutes };
  }
  const workedMinutes = outMin - inMin;
  const lateMinutes = Math.max(0, inMin - startMin - settings.graceMinutes);

  if (workedMinutes > 0 && workedMinutes < settings.halfDayThresholdMinutes) {
    return { status: 'half_day', lateMinutes };
  }

  if (lateMinutes > 0) {
    return { status: 'late', lateMinutes };
  }

  return { status: 'present', lateMinutes: 0 };
}

export interface IncomingPunchInput {
  device: BiometricDevice;
  deviceUserId: string;
  eventTimeUtc: string;
  direction?: PunchDirection;
  verificationMethod?: PunchVerificationMethod;
  clockSkewSeconds?: number;
}

export function processIncomingPunch(params: {
  input: IncomingPunchInput;
  teachers: Teacher[];
  existingEvents: AttendanceEvent[];
  existingRecords: TeacherAttendanceRecord[];
  approvedLeaveTeacherIdsOnDate: Set<string>;
  settings: SchoolSettings;
}): {
  event: AttendanceEvent;
  updatedRecord?: TeacherAttendanceRecord;
} {
  const { input, teachers, existingEvents, existingRecords, approvedLeaveTeacherIdsOnDate, settings } = params;
  const skew = input.clockSkewSeconds ?? input.device.clockOffsetSeconds ?? 0;
  const rawMs = Date.parse(input.eventTimeUtc);
  const correctedMs = Number.isNaN(rawMs) ? Date.now() : rawMs - skew * 1000;
  const correctedDate = new Date(correctedMs);

  // Format in school local timezone safely (falls back to UTC if invalid tz)
  let localDate = correctedDate.toISOString().slice(0, 10);
  let localTime = correctedDate.toISOString().slice(11, 19);
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: settings.timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(correctedDate);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
    localDate = `${get('year')}-${get('month')}-${get('day')}`;
    const hour = get('hour') === '24' ? '00' : get('hour');
    localTime = `${hour}:${get('minute')}:${get('second')}`;
  } catch {
    // Keep ISO UTC fallback
  }

  const normalizedUserId = input.deviceUserId.trim().toUpperCase();
  const matchedTeacher = teachers.find(
    (t) => t.deviceUserId?.trim().toUpperCase() === normalizedUserId,
  );
  const isUnmatched = !matchedTeacher;
  const isDuplicate = evaluateDuplicatePunch(
    existingEvents,
    input.device.id,
    normalizedUserId,
    input.eventTimeUtc,
    settings.duplicatePunchWindowMinutes,
  );

  const notes: string[] = [];
  if (isUnmatched) notes.push(`Unmatched device ID "${input.deviceUserId}" — assign to a teacher in Device Registry.`);
  if (isDuplicate) notes.push(`Duplicate ignored (within ${settings.duplicatePunchWindowMinutes} min window).`);
  if (Math.abs(skew) >= 30) notes.push(`Clock skew adjusted by ${skew > 0 ? '-' : '+'}${Math.abs(skew)}s.`);
  if (!isUnmatched && !isDuplicate) notes.push(`Matched to ${matchedTeacher.fullName} (${matchedTeacher.employeeCode}).`);

  const event: AttendanceEvent = {
    id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    idempotencyKey: buildIdempotencyKey(input.device.id, normalizedUserId, input.eventTimeUtc),
    deviceId: input.device.id,
    deviceUserId: input.deviceUserId.trim(),
    matchedTeacherId: matchedTeacher?.id,
    eventTimeUtc: input.eventTimeUtc,
    localDate,
    localTime,
    direction: input.direction ?? 'auto',
    verificationMethod: input.verificationMethod ?? 'simulated',
    isDuplicate,
    isUnmatched,
    clockSkewSeconds: skew,
    processingNote: notes.join(' '),
    receivedAt: new Date().toISOString(),
  };

  if (isUnmatched || isDuplicate || !matchedTeacher) {
    return { event };
  }

  const shortTime = localTime.slice(0, 5);
  const existing = existingRecords.find(
    (r) => r.teacherId === matchedTeacher.id && r.date === localDate,
  );

  let checkIn = existing?.checkIn;
  let checkOut = existing?.checkOut;
  const dir = input.direction ?? 'auto';

  if (dir === 'in') {
    checkIn = !checkIn || shortTime < checkIn ? shortTime : checkIn;
  } else if (dir === 'out') {
    checkOut = !checkOut || shortTime > checkOut ? shortTime : checkOut;
  } else {
    if (!checkIn) {
      checkIn = shortTime;
    } else if (shortTime < checkIn) {
      checkOut = checkOut ?? checkIn;
      checkIn = shortTime;
    } else if (!checkOut || shortTime > checkOut) {
      checkOut = shortTime;
    }
  }

  const resolved = resolveTeacherDailyStatus({
    date: localDate,
    checkIn,
    checkOut,
    isOnApprovedLeave: approvedLeaveTeacherIdsOnDate.has(matchedTeacher.id),
    shiftStart: matchedTeacher.shiftStart,
    settings,
  });

  const updatedRecord: TeacherAttendanceRecord = existing
    ? {
        ...existing,
        checkIn,
        checkOut,
        status: resolved.status,
        lateMinutes: resolved.lateMinutes,
        source: 'biometric',
        deviceId: input.device.id,
        version: existing.version + 1,
        updatedAt: new Date().toISOString(),
      }
    : {
        id: `ta-${matchedTeacher.id}-${localDate}`,
        teacherId: matchedTeacher.id,
        date: localDate,
        checkIn,
        checkOut,
        status: resolved.status,
        lateMinutes: resolved.lateMinutes,
        source: 'biometric',
        deviceId: input.device.id,
        version: 1,
        updatedAt: new Date().toISOString(),
      };

  return { event, updatedRecord };
}

export function daysBetweenInclusive(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return Math.floor((end - start) / 86_400_000) + 1;
}

export function canTeacherMarkSection(
  teacherId: string,
  classId: string,
  sectionId: string,
  assignments: Array<{ teacherId: string; classId: string; sectionId: string; isClassTeacher: boolean; canMarkAttendance: boolean }>,
): boolean {
  return assignments.some(
    (a) =>
      a.teacherId === teacherId &&
      a.classId === classId &&
      a.sectionId === sectionId &&
      (a.isClassTeacher || a.canMarkAttendance),
  );
}
