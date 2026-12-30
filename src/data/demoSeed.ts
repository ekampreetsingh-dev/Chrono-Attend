import type {
  DemoDatabase,
  Teacher,
  Student,
  SchoolClass,
  Section,
  ClassAssignment,
  TeacherAttendanceRecord,
  StudentAttendanceSubmission,
  StudentAttendanceEntry,
  BiometricDevice,
  AttendanceEvent,
  LeaveApplication,
  AppNotification,
  AuditLogEntry,
  SchoolSettings,
  Profile,
} from '../types/domain';
import { shiftIsoDate, todayIso } from '../lib/format';

export const DEMO_SCHEMA_VERSION = 1;

export function buildDemoSeed(): DemoDatabase {
  const today = todayIso();

  const settings: SchoolSettings = {
    schoolName: 'Meridian Senior Secondary School',
    schoolCode: 'MSSS-042',
    academicYear: '2026–2027',
    timezone: 'Asia/Kolkata',
    workStartTime: '08:00',
    workEndTime: '14:30',
    graceMinutes: 10,
    halfDayThresholdMinutes: 240,
    duplicatePunchWindowMinutes: 2,
    weeklyOffDays: [0], // Sunday
    holidays: [
      { date: '2026-01-26', name: 'Republic Day' },
      { date: '2026-08-15', name: 'Independence Day' },
      { date: '2026-10-02', name: 'Gandhi Jayanti' },
      { date: '2026-12-25', name: 'Christmas Day' },
    ],
    allowHalfDayStudentAttendance: true,
    lockSubmittedAfterHours: 24,
    biometricAutoSyncMinutes: 5,
    dataRetentionDays: 365,
  };

  const teachers: Teacher[] = [
    { id: 't-01', employeeCode: 'TCH-101', fullName: 'Dr. Kavita Nair', email: 'kavita.nair@meridian.edu', phone: '+91 98201 11042', department: 'Science', designation: 'Senior Lecturer (Physics)', joinDate: '2018-06-14', shiftStart: '08:00', shiftEnd: '14:30', deviceUserId: 'BIO-1001', status: 'active', approvalStatus: 'approved' },
    { id: 't-02', employeeCode: 'TCH-102', fullName: 'Ramesh Kulkarni', email: 'ramesh.k@meridian.edu', phone: '+91 98201 11043', department: 'Mathematics', designation: 'HOD Mathematics', joinDate: '2015-04-01', shiftStart: '08:00', shiftEnd: '14:30', deviceUserId: 'BIO-1002', status: 'active', approvalStatus: 'approved' },
    { id: 't-03', employeeCode: 'TCH-103', fullName: 'Ananya Deshmukh', email: 'ananya.d@meridian.edu', phone: '+91 98201 11044', department: 'English', designation: 'PGT English Literature', joinDate: '2020-07-08', shiftStart: '08:00', shiftEnd: '14:30', deviceUserId: 'BIO-1003', status: 'active', approvalStatus: 'approved' },
    { id: 't-04', employeeCode: 'TCH-104', fullName: 'Harpreet Singh Gill', email: 'harpreet.g@meridian.edu', phone: '+91 98201 11045', department: 'Computer Science', designation: 'Lab Coordinator', joinDate: '2021-02-15', shiftStart: '08:00', shiftEnd: '14:30', deviceUserId: 'BIO-1004', status: 'active', approvalStatus: 'approved' },
    { id: 't-05', employeeCode: 'TCH-105', fullName: 'Meenakshi Iyer', email: 'meenakshi.i@meridian.edu', phone: '+91 98201 11046', department: 'Humanities', designation: 'TGT History & Civics', joinDate: '2016-06-20', shiftStart: '08:00', shiftEnd: '14:30', deviceUserId: 'BIO-1005', status: 'active', approvalStatus: 'approved' },
    { id: 't-06', employeeCode: 'TCH-106', fullName: 'Vikramaditya Rao', email: 'vikram.r@meridian.edu', phone: '+91 98201 11047', department: 'Science', designation: 'PGT Chemistry', joinDate: '2019-08-12', shiftStart: '08:00', shiftEnd: '14:30', deviceUserId: 'BIO-1006', status: 'active', approvalStatus: 'approved' },
    { id: 't-07', employeeCode: 'TCH-107', fullName: 'Farah Siddiqui', email: 'farah.s@meridian.edu', phone: '+91 98201 11048', department: 'Languages', designation: 'TGT Hindi & Urdu', joinDate: '2022-03-04', shiftStart: '08:00', shiftEnd: '14:30', deviceUserId: 'BIO-1007', status: 'active', approvalStatus: 'approved' },
    { id: 't-08', employeeCode: 'TCH-108', fullName: 'Suresh Menon', email: 'suresh.m@meridian.edu', phone: '+91 98201 11049', department: 'Physical Ed.', designation: 'Sports Director', joinDate: '2014-07-01', shiftStart: '07:45', shiftEnd: '14:15', deviceUserId: 'BIO-1008', status: 'active', approvalStatus: 'approved' },
    { id: 't-09', employeeCode: 'TCH-109', fullName: 'Priya Chatterjee', email: 'priya.c@meridian.edu', phone: '+91 98201 11050', department: 'Commerce', designation: 'PGT Accountancy', joinDate: '2019-04-19', shiftStart: '08:00', shiftEnd: '14:30', deviceUserId: 'BIO-1009', status: 'active', approvalStatus: 'approved' },
    { id: 't-10', employeeCode: 'TCH-110', fullName: 'Nitin Verma', email: 'nitin.v@meridian.edu', phone: '+91 98201 11051', department: 'Mathematics', designation: 'TGT Mathematics', joinDate: '2023-06-05', shiftStart: '08:00', shiftEnd: '14:30', deviceUserId: 'BIO-1010', status: 'active', approvalStatus: 'approved' },
    { id: 't-11', employeeCode: 'TCH-111', fullName: 'Sunita Joshi', email: 'sunita.j@meridian.edu', phone: '+91 98201 11052', department: 'Science', designation: 'TGT Biology', joinDate: '2017-01-11', shiftStart: '08:00', shiftEnd: '14:30', deviceUserId: undefined, status: 'active', approvalStatus: 'approved' },
    { id: 't-12', employeeCode: 'TCH-112', fullName: 'Arjun Malhotra', email: 'arjun.m@meridian.edu', phone: '+91 98201 11053', department: 'Computer Science', designation: 'Junior Instructor', joinDate: '2026-11-18', shiftStart: '08:00', shiftEnd: '14:30', deviceUserId: undefined, status: 'active', approvalStatus: 'pending' },
  ];

  const profiles: Profile[] = [
    {
      id: 'u-admin-1',
      email: 'principal@meridian.edu',
      fullName: 'Rajeshwari Subramanian',
      role: 'admin',
      approvalStatus: 'approved',
      phone: '+91 98200 00001',
      avatarInitials: 'RS',
      createdAt: '2024-01-10T06:00:00Z',
    },
    {
      id: 'u-teacher-1',
      email: 'kavita.nair@meridian.edu',
      fullName: 'Dr. Kavita Nair',
      role: 'teacher',
      approvalStatus: 'approved',
      phone: '+91 98201 11042',
      avatarInitials: 'KN',
      teacherId: 't-01',
      createdAt: '2024-01-12T06:00:00Z',
    },
  ];

  const classes: SchoolClass[] = [
    { id: 'c-9', name: 'Grade 9', gradeLevel: 9, department: 'Secondary' },
    { id: 'c-10', name: 'Grade 10', gradeLevel: 10, department: 'Secondary' },
    { id: 'c-11', name: 'Grade 11', gradeLevel: 11, department: 'Senior Secondary' },
    { id: 'c-12', name: 'Grade 12', gradeLevel: 12, department: 'Senior Secondary' },
  ];

  const sections: Section[] = [
    { id: 's-9a', classId: 'c-9', name: 'A', room: 'Room 201', capacity: 36 },
    { id: 's-9b', classId: 'c-9', name: 'B', room: 'Room 202', capacity: 36 },
    { id: 's-10a', classId: 'c-10', name: 'A', room: 'Room 301', capacity: 38 },
    { id: 's-10b', classId: 'c-10', name: 'B', room: 'Room 302', capacity: 38 },
    { id: 's-11a', classId: 'c-11', name: 'Science A', room: 'Lab Wing 1', capacity: 32 },
    { id: 's-12a', classId: 'c-12', name: 'Science A', room: 'Lab Wing 2', capacity: 30 },
  ];

  const classAssignments: ClassAssignment[] = [
    { id: 'ca-1', teacherId: 't-01', classId: 'c-10', sectionId: 's-10a', subject: 'Physics', isClassTeacher: true, canMarkAttendance: true },
    { id: 'ca-2', teacherId: 't-01', classId: 'c-11', sectionId: 's-11a', subject: 'Physics', isClassTeacher: false, canMarkAttendance: true },
    { id: 'ca-3', teacherId: 't-01', classId: 'c-12', sectionId: 's-12a', subject: 'Physics Lab', isClassTeacher: false, canMarkAttendance: false },
    { id: 'ca-4', teacherId: 't-02', classId: 'c-10', sectionId: 's-10b', subject: 'Mathematics', isClassTeacher: true, canMarkAttendance: true },
    { id: 'ca-5', teacherId: 't-03', classId: 'c-9', sectionId: 's-9a', subject: 'English', isClassTeacher: true, canMarkAttendance: true },
    { id: 'ca-6', teacherId: 't-04', classId: 'c-9', sectionId: 's-9b', subject: 'Computer Science', isClassTeacher: true, canMarkAttendance: true },
    { id: 'ca-7', teacherId: 't-06', classId: 'c-11', sectionId: 's-11a', subject: 'Chemistry', isClassTeacher: true, canMarkAttendance: true },
    { id: 'ca-8', teacherId: 't-09', classId: 'c-12', sectionId: 's-12a', subject: 'Accountancy', isClassTeacher: true, canMarkAttendance: true },
  ];

  const firstNames = [
    'Aarav', 'Diya', 'Vihaan', 'Ananya', 'Ishaan', 'Myra', 'Kabir', 'Saanvi',
    'Reyansh', 'Aadhya', 'Arjun', 'Riya', 'Dev', 'Zoya', 'Karan', 'Meera',
    'Rohan', 'Tanvi', 'Aditya', 'Nisha', 'Siddharth', 'Kritika', 'Parth', 'Ira',
  ];
  const lastNames = [
    'Sharma', 'Patel', 'Reddy', 'Nair', 'Gupta', 'Mehta', 'Kapoor', 'Iyer',
    'Verma', 'Joshi', 'Banerjee', 'Kulkarni', 'Malik', 'Chauhan', 'Bose', 'Das',
  ];
  const students: Student[] = [];
  let admCounter = 2401;
  sections.forEach((sec, sIdx) => {
    const count = 14 + (sIdx % 3) * 2; // 14-18 realistic students per section (~96 total)
    for (let r = 1; r <= count; r += 1) {
      const fn = firstNames[(sIdx * 7 + r * 3) % firstNames.length];
      const ln = lastNames[(sIdx * 5 + r * 2) % lastNames.length];
      students.push({
        id: `stu-${sec.id}-${r}`,
        admissionNo: `ADM-${admCounter}`,
        rollNo: r,
        fullName: `${fn} ${ln}`,
        classId: sec.classId,
        sectionId: sec.id,
        guardianName: `${lastNames[(sIdx * 5 + r * 2) % lastNames.length]} Family`,
        guardianPhone: `+91 98${String(100 + sIdx).padStart(3, '0')} ${String(12000 + admCounter).slice(-5)}`,
        status: 'active',
      });
      admCounter += 1;
    }
  });

  // 14-day history for teacher attendance (excluding Sundays)
  const teacherAttendance: TeacherAttendanceRecord[] = [];
  for (let offset = 13; offset >= 0; offset -= 1) {
    const date = shiftIsoDate(today, -offset);
    const dow = new Date(`${date}T12:00:00Z`).getUTCDay();
    if (dow === 0) continue; // Sunday weekly off

    teachers.forEach((t, idx) => {
      if (t.approvalStatus !== 'approved') return;
      const isToday = offset === 0;
      let status: TeacherAttendanceRecord['status'] = 'present';
      let checkIn: string | undefined = `07:${String(46 + ((idx * 3 + offset) % 14)).padStart(2, '0')}`;
      let checkOut: string | undefined = isToday ? undefined : `14:${String(28 + (idx % 12)).padStart(2, '0')}`;
      let lateMinutes = 0;
      let source: TeacherAttendanceRecord['source'] = 'biometric';
      let remarks: string | undefined;

      if (idx === 4 && offset <= 1) {
        status = 'on_leave';
        checkIn = undefined;
        checkOut = undefined;
        source = 'leave';
        remarks = 'Approved medical leave';
      } else if (idx === 9 && offset === 0) {
        status = 'absent';
        checkIn = undefined;
        checkOut = undefined;
        source = 'system';
        remarks = 'No biometric punch received';
      } else if ((idx + offset) % 9 === 0 && idx !== 0) {
        status = 'late';
        lateMinutes = 14 + (idx % 16);
        checkIn = `08:${String(10 + lateMinutes).padStart(2, '0')}`;
        remarks = `Arrived ${lateMinutes}m past grace window`;
      } else if (idx === 6 && offset === 0) {
        status = 'incomplete_punch';
        checkIn = '07:58';
        checkOut = undefined;
        remarks = 'Missing afternoon check-out punch';
      } else if (idx === 7 && offset === 3) {
        status = 'half_day';
        checkIn = '08:02';
        checkOut = '11:40';
        remarks = 'Left early for district sports meet';
      } else if (idx === 10 && offset === 2) {
        status = 'absent';
        checkIn = undefined;
        checkOut = undefined;
        source = 'manual';
        remarks = 'Unplanned absence';
      } else if (isToday) {
        // Keep morning punches crisp for today so dashboard reflects active day
        checkOut = idx % 3 === 0 ? '14:32' : undefined;
        if (status === 'present' && !checkOut && idx === 6) {
          status = 'incomplete_punch';
        }
      }

      teacherAttendance.push({
        id: `ta-${t.id}-${date}`,
        teacherId: t.id,
        date,
        status,
        checkIn,
        checkOut,
        source,
        deviceId: source === 'biometric' ? (idx % 2 === 0 ? 'dev-1' : 'dev-2') : undefined,
        lateMinutes,
        remarks,
        version: 1,
        updatedAt: `${date}T08:45:00Z`,
      });
    });
  }

  // Student submissions for past 7 days + today (4 sections submitted today, 2 pending)
  const studentSubmissions: StudentAttendanceSubmission[] = [];
  const studentEntries: StudentAttendanceEntry[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = shiftIsoDate(today, -offset);
    const dow = new Date(`${date}T12:00:00Z`).getUTCDay();
    if (dow === 0) continue;

    sections.forEach((sec, sIdx) => {
      // Leave s-10b and s-12a unsubmitted today to showcase live pending queue
      if (offset === 0 && (sec.id === 's-10b' || sec.id === 's-12a')) return;

      const secStudents = students.filter((st) => st.sectionId === sec.id);
      const assigned = classAssignments.find((a) => a.sectionId === sec.id && a.isClassTeacher);
      const teacherId = assigned?.teacherId ?? 't-01';
      const subId = `sub-${sec.id}-${date}`;

      let presentCount = 0;
      let absentCount = 0;
      let leaveCount = 0;
      let halfDayCount = 0;

      secStudents.forEach((st, idx) => {
        const seed = (idx + sIdx * 3 + offset * 5) % 23;
        let status: StudentAttendanceEntry['status'] = 'present';
        if (seed === 2) status = 'absent';
        else if (seed === 11) status = 'on_leave';
        else if (seed === 19) status = 'half_day';

        if (status === 'present') presentCount += 1;
        else if (status === 'absent') absentCount += 1;
        else if (status === 'on_leave') leaveCount += 1;
        else halfDayCount += 1;

        studentEntries.push({
          id: `se-${sec.id}-${st.id}-${date}`,
          submissionId: subId,
          studentId: st.id,
          classId: sec.classId,
          sectionId: sec.id,
          date,
          status,
          markedByTeacherId: teacherId,
          updatedAt: `${date}T09:05:00Z`,
        });
      });

      studentSubmissions.push({
        id: subId,
        classId: sec.classId,
        sectionId: sec.id,
        date,
        submittedByTeacherId: teacherId,
        submittedAt: `${date}T09:05:00Z`,
        updatedAt: `${date}T09:05:00Z`,
        locked: offset > 0,
        version: 1,
        totalStudents: secStudents.length,
        presentCount,
        absentCount,
        leaveCount,
        halfDayCount,
      });
    });
  }

  const devices: BiometricDevice[] = [
    {
      id: 'dev-1',
      name: 'Main Gate — Admin Block',
      serialNumber: 'ZK-FP900-2201',
      location: 'Ground Floor Main Entrance',
      hardwareType: 'fingerprint_terminal',
      protocol: 'demo_simulation',
      endpointUrl: 'https://gateway.meridian.edu/v1/ingest/gate-1',
      connectivity: 'demo_simulation',
      timezone: 'Asia/Kolkata',
      clockOffsetSeconds: 2,
      lastSyncAt: new Date(Date.now() - 4 * 60_000).toISOString(),
      totalEventsReceived: 1284,
      unmatchedCount: 1,
      isDemoSimulated: true,
    },
    {
      id: 'dev-2',
      name: 'Science Wing Staff Lounge',
      serialNumber: 'HK-FR400-8842',
      location: 'Block B, 2nd Floor',
      hardwareType: 'face_recognition',
      protocol: 'http_webhook',
      endpointUrl: 'https://api.chronoattend.app/functions/v1/biometric-ingest',
      connectivity: 'connected',
      timezone: 'Asia/Kolkata',
      clockOffsetSeconds: 0,
      lastSyncAt: new Date(Date.now() - 9 * 60_000).toISOString(),
      totalEventsReceived: 942,
      unmatchedCount: 0,
      isDemoSimulated: true,
    },
    {
      id: 'dev-3',
      name: 'Sports Complex RFID Reader',
      serialNumber: 'RF-220-1104',
      location: 'Indoor Court Gate',
      hardwareType: 'rfid_reader',
      protocol: 'local_gateway',
      connectivity: 'synchronising',
      timezone: 'Asia/Kolkata',
      clockOffsetSeconds: 48,
      lastSyncAt: new Date(Date.now() - 27 * 60_000).toISOString(),
      totalEventsReceived: 318,
      unmatchedCount: 0,
      isDemoSimulated: true,
    },
    {
      id: 'dev-4',
      name: 'Annex Building Terminal',
      serialNumber: 'ZK-FP900-2209',
      location: 'East Annex Lobby',
      hardwareType: 'hybrid_biometric',
      protocol: 'vendor_api',
      connectivity: 'error',
      timezone: 'Asia/Kolkata',
      clockOffsetSeconds: 0,
      lastSyncAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
      totalEventsReceived: 412,
      unmatchedCount: 1,
      errorMessage: 'Vendor API polling timeout (HTTP 504). Retry scheduled or import CSV fallback.',
      isDemoSimulated: true,
    },
  ];

  const attendanceEvents: AttendanceEvent[] = [
    {
      id: 'ev-101',
      idempotencyKey: 'dev-1::BIO-1001::today-0752',
      deviceId: 'dev-1',
      deviceUserId: 'BIO-1001',
      matchedTeacherId: 't-01',
      eventTimeUtc: `${today}T02:22:14Z`,
      localDate: today,
      localTime: '07:52:14',
      direction: 'in',
      verificationMethod: 'fingerprint',
      isDuplicate: false,
      isUnmatched: false,
      clockSkewSeconds: 2,
      processingNote: 'Matched to Dr. Kavita Nair (TCH-101).',
      receivedAt: new Date(Date.now() - 50 * 60_000).toISOString(),
    },
    {
      id: 'ev-102',
      idempotencyKey: 'dev-1::BIO-1001::today-0753',
      deviceId: 'dev-1',
      deviceUserId: 'BIO-1001',
      matchedTeacherId: 't-01',
      eventTimeUtc: `${today}T02:23:02Z`,
      localDate: today,
      localTime: '07:53:02',
      direction: 'in',
      verificationMethod: 'fingerprint',
      isDuplicate: true,
      isUnmatched: false,
      clockSkewSeconds: 2,
      processingNote: 'Duplicate ignored (within 2 min window).',
      receivedAt: new Date(Date.now() - 49 * 60_000).toISOString(),
    },
    {
      id: 'ev-103',
      idempotencyKey: 'dev-2::BIO-1002::today-0749',
      deviceId: 'dev-2',
      deviceUserId: 'BIO-1002',
      matchedTeacherId: 't-02',
      eventTimeUtc: `${today}T02:19:41Z`,
      localDate: today,
      localTime: '07:49:41',
      direction: 'in',
      verificationMethod: 'face',
      isDuplicate: false,
      isUnmatched: false,
      clockSkewSeconds: 0,
      processingNote: 'Matched to Ramesh Kulkarni (TCH-102).',
      receivedAt: new Date(Date.now() - 53 * 60_000).toISOString(),
    },
    {
      id: 'ev-104',
      idempotencyKey: 'dev-1::BIO-9942::today-0806',
      deviceId: 'dev-1',
      deviceUserId: 'BIO-9942',
      matchedTeacherId: undefined,
      eventTimeUtc: `${today}T02:36:18Z`,
      localDate: today,
      localTime: '08:06:18',
      direction: 'in',
      verificationMethod: 'rfid',
      isDuplicate: false,
      isUnmatched: true,
      clockSkewSeconds: 2,
      processingNote: 'Unmatched device ID "BIO-9942" — assign to a teacher in Device Registry.',
      receivedAt: new Date(Date.now() - 35 * 60_000).toISOString(),
    },
    {
      id: 'ev-105',
      idempotencyKey: 'dev-3::BIO-1008::today-0741',
      deviceId: 'dev-3',
      deviceUserId: 'BIO-1008',
      matchedTeacherId: 't-08',
      eventTimeUtc: `${today}T02:12:08Z`,
      localDate: today,
      localTime: '07:41:20',
      direction: 'in',
      verificationMethod: 'rfid',
      isDuplicate: false,
      isUnmatched: false,
      clockSkewSeconds: 48,
      processingNote: 'Clock skew adjusted by -48s. Matched to Suresh Menon (TCH-108).',
      receivedAt: new Date(Date.now() - 62 * 60_000).toISOString(),
    },
  ];

  const leaves: LeaveApplication[] = [
    {
      id: 'lv-1',
      teacherId: 't-05',
      category: 'sick',
      startDate: shiftIsoDate(today, -1),
      endDate: today,
      days: 2,
      reason: 'Recovering from seasonal fever; doctor advised two days rest.',
      status: 'approved',
      adminRemarks: 'Approved. Substitution assigned for Grade 9A.',
      reviewedBy: 'Rajeshwari Subramanian',
      reviewedAt: `${shiftIsoDate(today, -1)}T07:10:00Z`,
      createdAt: `${shiftIsoDate(today, -2)}T16:20:00Z`,
    },
    {
      id: 'lv-2',
      teacherId: 't-01',
      category: 'duty',
      startDate: shiftIsoDate(today, 3),
      endDate: shiftIsoDate(today, 4),
      days: 2,
      reason: 'CBSE Regional Science Exhibition jury duty at Pune center.',
      status: 'pending',
      createdAt: `${shiftIsoDate(today, -1)}T11:45:00Z`,
    },
    {
      id: 'lv-3',
      teacherId: 't-03',
      category: 'casual',
      startDate: shiftIsoDate(today, 5),
      endDate: shiftIsoDate(today, 5),
      days: 1,
      reason: 'Family registration appointment during morning hours.',
      status: 'pending',
      createdAt: `${today}T06:55:00Z`,
    },
    {
      id: 'lv-4',
      teacherId: 't-07',
      category: 'earned',
      startDate: shiftIsoDate(today, -8),
      endDate: shiftIsoDate(today, -7),
      days: 2,
      reason: 'Attended sister wedding ceremony out of station.',
      status: 'approved',
      adminRemarks: 'Approved in advance.',
      reviewedBy: 'Rajeshwari Subramanian',
      reviewedAt: `${shiftIsoDate(today, -11)}T10:15:00Z`,
      createdAt: `${shiftIsoDate(today, -12)}T09:00:00Z`,
    },
    {
      id: 'lv-5',
      teacherId: 't-10',
      category: 'casual',
      startDate: shiftIsoDate(today, -4),
      endDate: shiftIsoDate(today, -4),
      days: 1,
      reason: 'Personal errand during mid-week exam preparation.',
      status: 'rejected',
      adminRemarks: 'Deferred due to Grade 10 mock math assessment.',
      reviewedBy: 'Rajeshwari Subramanian',
      reviewedAt: `${shiftIsoDate(today, -5)}T13:30:00Z`,
      createdAt: `${shiftIsoDate(today, -6)}T15:10:00Z`,
    },
  ];

  const notifications: AppNotification[] = [
    {
      id: 'n-1',
      recipientRole: 'admin',
      category: 'device',
      severity: 'error',
      title: 'Annex Building Terminal unreachable',
      message: 'ZK-FP900-2209 returned HTTP 504 on last sync. Use CSV import fallback until network recovers.',
      read: false,
      createdAt: new Date(Date.now() - 28 * 60_000).toISOString(),
    },
    {
      id: 'n-2',
      recipientRole: 'admin',
      category: 'leave',
      severity: 'warning',
      title: '2 leave requests awaiting review',
      message: 'Dr. Kavita Nair (Duty) and Ananya Deshmukh (Casual) submitted applications.',
      read: false,
      createdAt: new Date(Date.now() - 45 * 60_000).toISOString(),
    },
    {
      id: 'n-3',
      recipientRole: 'admin',
      category: 'approval',
      severity: 'info',
      title: 'New teacher account pending approval',
      message: 'Arjun Malhotra (Computer Science) awaits administrator approval before login.',
      read: false,
      createdAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
    },
    {
      id: 'n-4',
      recipientRole: 'teacher',
      category: 'attendance',
      severity: 'success',
      title: 'Grade 10A attendance recorded',
      message: 'Daily roll call was submitted and synced with the central register.',
      read: false,
      createdAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
    },
    {
      id: 'n-5',
      recipientRole: 'all',
      category: 'device',
      severity: 'warning',
      title: 'Duplicate punch ignored automatically',
      message: 'Repeated fingerprint tap on Main Gate within 2 minutes was deduplicated without modifying check-in.',
      read: true,
      createdAt: new Date(Date.now() - 48 * 60_000).toISOString(),
    },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'aud-1',
      actorName: 'Dr. Kavita Nair',
      actorRole: 'teacher',
      action: 'STUDENT_ATTENDANCE_SUBMITTED',
      entityType: 'student_submission',
      entityId: `sub-s-10a-${today}`,
      summary: 'Submitted Grade 10A student attendance',
      details: 'Present: 14, Absent: 1, Leave: 1',
      createdAt: new Date(Date.now() - 95 * 60_000).toISOString(),
    },
    {
      id: 'aud-2',
      actorName: 'System Processor',
      actorRole: 'admin',
      action: 'BIOMETRIC_DUPLICATE_IGNORED',
      entityType: 'attendance_event',
      entityId: 'ev-102',
      summary: 'Deduplicated punch for BIO-1001 at Main Gate',
      details: 'Event within 2 min window of ev-101.',
      createdAt: new Date(Date.now() - 49 * 60_000).toISOString(),
    },
    {
      id: 'aud-3',
      actorName: 'Rajeshwari Subramanian',
      actorRole: 'admin',
      action: 'LEAVE_APPROVED',
      entityType: 'leave_application',
      entityId: 'lv-1',
      summary: 'Approved 2-day sick leave for Meenakshi Iyer',
      details: 'Teacher attendance records marked on_leave automatically.',
      createdAt: `${shiftIsoDate(today, -1)}T07:10:00Z`,
    },
    {
      id: 'aud-4',
      actorName: 'Rajeshwari Subramanian',
      actorRole: 'admin',
      action: 'DEVICE_REGISTERED',
      entityType: 'biometric_device',
      entityId: 'dev-3',
      summary: 'Registered Sports Complex RFID Reader (RF-220-1104)',
      details: 'Protocol: local_gateway, Timezone: Asia/Kolkata',
      createdAt: `${shiftIsoDate(today, -4)}T11:22:00Z`,
    },
  ];

  return {
    schemaVersion: DEMO_SCHEMA_VERSION,
    seedDate: today,
    profiles,
    teachers,
    students,
    classes,
    sections,
    classAssignments,
    teacherAttendance,
    studentSubmissions,
    studentEntries,
    corrections: [],
    devices,
    attendanceEvents,
    leaves,
    notifications,
    auditLogs,
    settings,
  };
}
