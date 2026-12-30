import { z } from 'zod';

export const LoginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

export const RegisterTeacherSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter the full name (at least 2 characters).').max(80),
  email: z.string().trim().email('Enter a valid school email address.'),
  phone: z.string().trim().min(7, 'Enter a valid phone number.').max(20),
  department: z.string().trim().min(2, 'Select or enter a department.').max(60),
  designation: z.string().trim().min(2, 'Enter the designation.').max(60),
  shiftStart: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm format.'),
  shiftEnd: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm format.'),
  deviceUserId: z.string().trim().max(32).optional(),
});

export const LeaveApplicationSchema = z
  .object({
    category: z.enum(['casual', 'sick', 'earned', 'maternity', 'duty', 'emergency']),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a valid start date.'),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a valid end date.'),
    reason: z.string().trim().min(8, 'Provide a brief reason (at least 8 characters).').max(400),
  })
  .refine((val) => val.endDate >= val.startDate, {
    message: 'End date must be on or after the start date.',
    path: ['endDate'],
  });

export const DeviceRegistrationSchema = z.object({
  name: z.string().trim().min(3, 'Device name must be at least 3 characters.').max(80),
  serialNumber: z.string().trim().min(4, 'Enter the hardware serial number.').max(50),
  location: z.string().trim().min(2, 'Enter the physical placement location.').max(80),
  hardwareType: z.enum([
    'fingerprint_terminal',
    'rfid_reader',
    'face_recognition',
    'hybrid_biometric',
    'gateway_bridge',
  ]),
  protocol: z.enum([
    'vendor_api',
    'http_webhook',
    'local_gateway',
    'vendor_sdk',
    'csv_import',
    'demo_simulation',
  ]),
  endpointUrl: z.string().trim().url('Enter a valid https:// or http:// endpoint URL.').optional().or(z.literal('')),
  timezone: z.string().trim().min(2),
});

export const AttendanceCorrectionSchema = z.object({
  newStatus: z.enum([
    'present',
    'absent',
    'late',
    'half_day',
    'on_leave',
    'holiday',
    'weekly_off',
    'incomplete_punch',
  ]),
  checkIn: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal('')),
  checkOut: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal('')),
  reason: z.string().trim().min(6, 'Provide a clear audit reason (min 6 characters).').max(300),
});
