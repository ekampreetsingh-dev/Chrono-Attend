import { describe, expect, it } from 'vitest';
import {
  canTeacherMarkSection,
  daysBetweenInclusive,
  evaluateDuplicatePunch,
  processIncomingPunch,
  resolveTeacherDailyStatus,
} from './attendanceEngine';
import { buildDemoSeed } from '../data/demoSeed';
import { parseBiometricCsvLog } from '../data/biometricAdapters';
import { sanitizeCell } from './exports';

describe('ChronoAttend Domain Engine', () => {
  const seed = buildDemoSeed();
  const device = seed.devices[0];
  const settings = seed.settings;

  it('resolves on-time, late, half-day, incomplete, leave, and weekly-off statuses', () => {
    const weekday = '2026-12-30'; // Wednesday
    const sunday = '2026-12-27';

    expect(
      resolveTeacherDailyStatus({ date: sunday, checkIn: '08:00', checkOut: '14:30', isOnApprovedLeave: false, shiftStart: '08:00', settings }).status,
    ).toBe('weekly_off');

    expect(
      resolveTeacherDailyStatus({ date: weekday, checkIn: undefined, checkOut: undefined, isOnApprovedLeave: true, shiftStart: '08:00', settings }).status,
    ).toBe('on_leave');

    expect(
      resolveTeacherDailyStatus({ date: weekday, checkIn: '08:08', checkOut: '14:30', isOnApprovedLeave: false, shiftStart: '08:00', settings }),
    ).toEqual({ status: 'present', lateMinutes: 0 });

    expect(
      resolveTeacherDailyStatus({ date: weekday, checkIn: '08:25', checkOut: '14:30', isOnApprovedLeave: false, shiftStart: '08:00', settings }),
    ).toEqual({ status: 'late', lateMinutes: 15 });

    expect(
      resolveTeacherDailyStatus({ date: weekday, checkIn: '08:00', checkOut: '11:00', isOnApprovedLeave: false, shiftStart: '08:00', settings }).status,
    ).toBe('half_day');

    expect(
      resolveTeacherDailyStatus({ date: weekday, checkIn: '07:55', checkOut: undefined, isOnApprovedLeave: false, shiftStart: '08:00', settings }).status,
    ).toBe('incomplete_punch');
  });

  it('suppresses duplicate punches inside duplicatePunchWindowMinutes', () => {
    const t1 = '2026-12-30T02:22:00Z';
    const existing = [
      {
        id: 'e1',
        idempotencyKey: 'k1',
        deviceId: device.id,
        deviceUserId: 'BIO-1001',
        eventTimeUtc: t1,
        localDate: '2026-12-30',
        localTime: '07:52:00',
        direction: 'in' as const,
        verificationMethod: 'fingerprint' as const,
        isDuplicate: false,
        isUnmatched: false,
        clockSkewSeconds: 0,
        processingNote: 'ok',
        receivedAt: t1,
      },
    ];

    expect(evaluateDuplicatePunch(existing, device.id, 'BIO-1001', '2026-12-30T02:23:10Z', 2)).toBe(true);
    expect(evaluateDuplicatePunch(existing, device.id, 'BIO-1001', '2026-12-30T02:30:00Z', 2)).toBe(false);
  });

  it('flags unmatched device user IDs without modifying attendance records', () => {
    const res = processIncomingPunch({
      input: {
        device,
        deviceUserId: 'BIO-UNKNOWN-99',
        eventTimeUtc: '2026-12-30T03:00:00Z',
        direction: 'in',
        verificationMethod: 'simulated',
      },
      teachers: seed.teachers,
      existingEvents: [],
      existingRecords: [],
      approvedLeaveTeacherIdsOnDate: new Set(),
      settings,
    });
    expect(res.event.isUnmatched).toBe(true);
    expect(res.updatedRecord).toBeUndefined();
  });

  it('adjusts timestamps for reported device clock skew', () => {
    const res = processIncomingPunch({
      input: {
        device,
        deviceUserId: 'BIO-1002',
        eventTimeUtc: '2026-12-30T02:35:00Z',
        clockSkewSeconds: 60,
        direction: 'in',
      },
      teachers: seed.teachers,
      existingEvents: [],
      existingRecords: [],
      approvedLeaveTeacherIdsOnDate: new Set(),
      settings,
    });
    expect(res.event.clockSkewSeconds).toBe(60);
    expect(res.event.processingNote).toContain('Clock skew adjusted');
    expect(res.updatedRecord?.teacherId).toBe('t-02');
  });

  it('enforces teacher section marking permissions accurately', () => {
    expect(canTeacherMarkSection('t-01', 'c-10', 's-10a', seed.classAssignments)).toBe(true);
    expect(canTeacherMarkSection('t-01', 'c-12', 's-12a', seed.classAssignments)).toBe(false);
    expect(canTeacherMarkSection('t-01', 'c-9', 's-9a', seed.classAssignments)).toBe(false);
  });

  it('computes inclusive leave day counts', () => {
    expect(daysBetweenInclusive('2026-12-30', '2026-12-30')).toBe(1);
    expect(daysBetweenInclusive('2026-12-28', '2026-12-30')).toBe(3);
    expect(daysBetweenInclusive('2026-12-31', '2026-12-30')).toBe(0);
  });

  it('parses biometric CSV logs safely', () => {
    const csv = `device_user_id,event_time_utc,direction,method\nBIO-1001,2026-12-30T02:20:00Z,in,fingerprint\ninvalid-line\nBIO-1002,2026-12-30T09:00:00Z,out,rfid`;
    const rows = parseBiometricCsvLog(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0].deviceUserId).toBe('BIO-1001');
    expect(rows[1].direction).toBe('out');
  });

  it('flags inverted check-out earlier than check-in as incomplete_punch', () => {
    const res = resolveTeacherDailyStatus({
      date: '2026-12-30',
      checkIn: '14:00',
      checkOut: '08:00',
      isOnApprovedLeave: false,
      shiftStart: '08:00',
      settings,
    });
    expect(res.status).toBe('incomplete_punch');
  });

  it('recognizes configured school holidays before absent checks', () => {
    const res = resolveTeacherDailyStatus({
      date: '2026-12-25',
      checkIn: undefined,
      checkOut: undefined,
      isOnApprovedLeave: false,
      shiftStart: '08:00',
      settings,
    });
    expect(res.status).toBe('holiday');
  });

  it('supports cross-device duplicate suppression inside duplicate window', () => {
    const t1 = '2026-12-30T02:22:00Z';
    const existing = [
      {
        id: 'e-cross',
        idempotencyKey: 'kc',
        deviceId: 'dev-1',
        deviceUserId: 'BIO-1001',
        eventTimeUtc: t1,
        localDate: '2026-12-30',
        localTime: '07:52:00',
        direction: 'in' as const,
        verificationMethod: 'fingerprint' as const,
        isDuplicate: false,
        isUnmatched: false,
        clockSkewSeconds: 0,
        processingNote: 'ok',
        receivedAt: t1,
      },
    ];
    expect(evaluateDuplicatePunch(existing, 'dev-2', 'BIO-1001', '2026-12-30T02:23:00Z', 2, false)).toBe(false);
    expect(evaluateDuplicatePunch(existing, 'dev-2', 'BIO-1001', '2026-12-30T02:23:00Z', 2, true)).toBe(true);
  });

  it('parses quoted CSV fields cleanly without splitting inside quotes', () => {
    const csv = `device_user_id,event_time_utc,direction,method\n"BIO-1001","2026-12-30T02:20:00Z","in","fingerprint"`;
    const rows = parseBiometricCsvLog(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].deviceUserId).toBe('BIO-1001');
    expect(rows[0].verificationMethod).toBe('fingerprint');
  });

  it('neutralizes CSV formula injection payloads', () => {
    expect(sanitizeCell('=CMD|"/C calc"!A0')).toBe("'=CMD|\"/C calc\"!A0");
    expect(sanitizeCell('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)");
    expect(sanitizeCell('@HYPERLINK("http://x")')).toBe("'@HYPERLINK(\"http://x\")");
    expect(sanitizeCell('-10+2')).toBe("'-10+2");
    expect(sanitizeCell('Normal Name')).toBe('Normal Name');
  });
});
