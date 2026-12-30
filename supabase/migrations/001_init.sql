-- ChronoAttend — Production PostgreSQL + Supabase Migration
-- Safe relational schema with strict RLS, immutable event/audit logs,
-- optimistic concurrency, and zero raw biometric template storage.

create extension if not exists pgcrypto;

-- 1. Enums
create type public.user_role as enum ('admin', 'teacher');
create type public.approval_status as enum ('pending', 'approved', 'rejected', 'suspended');
create type public.teacher_attendance_status as enum (
  'present', 'absent', 'late', 'half_day', 'on_leave', 'holiday', 'weekly_off', 'incomplete_punch'
);
create type public.student_attendance_status as enum ('present', 'absent', 'on_leave', 'half_day');
create type public.leave_category as enum ('casual', 'sick', 'earned', 'maternity', 'duty', 'emergency');
create type public.leave_status as enum ('pending', 'approved', 'rejected', 'cancelled');
create type public.device_protocol as enum (
  'vendor_api', 'http_webhook', 'local_gateway', 'vendor_sdk', 'csv_import', 'demo_simulation'
);
create type public.device_connectivity as enum (
  'connected', 'disconnected', 'synchronising', 'error', 'demo_simulation'
);

-- 2. Core Tables
create table public.schools (
  id uuid primary key default gen_random_uuid(),
  school_code text not null unique,
  name text not null,
  logo_url text,
  academic_year text not null,
  timezone text not null default 'UTC',
  work_start_time time not null default '08:00',
  work_end_time time not null default '14:30',
  grace_minutes int not null default 10 check (grace_minutes >= 0 and grace_minutes <= 60),
  half_day_threshold_minutes int not null default 240,
  duplicate_punch_window_minutes int not null default 2 check (duplicate_punch_window_minutes between 1 and 30),
  weekly_off_days int[] not null default '{0}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  school_id uuid not null references public.schools(id),
  email text not null unique,
  full_name text not null,
  role public.user_role not null default 'teacher',
  approval_status public.approval_status not null default 'pending',
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.teachers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  profile_id uuid unique references public.profiles(id) on delete set null,
  employee_code text not null,
  full_name text not null,
  email text not null,
  phone text,
  department text not null,
  designation text not null,
  join_date date not null,
  shift_start time not null default '08:00',
  shift_end time not null default '14:30',
  device_user_id text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  approval_status public.approval_status not null default 'pending',
  created_at timestamptz not null default now(),
  unique (school_id, employee_code),
  unique (school_id, device_user_id)
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  name text not null,
  grade_level int not null,
  department text not null,
  unique (school_id, name)
);

create table public.sections (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  class_id uuid not null references public.classes(id) on delete cascade,
  name text not null,
  room text,
  capacity int not null default 40,
  unique (class_id, name)
);

create table public.class_assignments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  section_id uuid not null references public.sections(id) on delete cascade,
  subject text not null,
  is_class_teacher boolean not null default false,
  can_mark_attendance boolean not null default false,
  unique (teacher_id, section_id, subject)
);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  admission_no text not null,
  roll_no int not null,
  full_name text not null,
  class_id uuid not null references public.classes(id),
  section_id uuid not null references public.sections(id),
  guardian_name text,
  guardian_phone text,
  status text not null default 'active' check (status in ('active', 'transferred')),
  unique (school_id, admission_no),
  unique (section_id, roll_no)
);

create table public.biometric_devices (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  name text not null,
  serial_number text not null unique,
  location text not null,
  hardware_type text not null,
  protocol public.device_protocol not null,
  endpoint_url text,
  connectivity public.device_connectivity not null default 'disconnected',
  timezone text not null default 'UTC',
  clock_offset_seconds int not null default 0,
  last_sync_at timestamptz,
  error_message text,
  created_at timestamptz not null default now()
);

-- Separate server-only credentials / webhook hashes table (never exposed to clients)
create table public.device_integrations (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.biometric_devices(id) on delete cascade,
  webhook_secret_hash text not null,
  vendor_api_ref text,
  enabled boolean not null default true,
  rotated_at timestamptz not null default now()
);

-- Append-only immutable raw punch events (NO fingerprint/face templates stored)
create table public.attendance_events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  idempotency_key text not null unique,
  device_id uuid not null references public.biometric_devices(id),
  device_user_id text not null,
  matched_teacher_id uuid references public.teachers(id),
  event_time_utc timestamptz not null,
  local_date date not null,
  local_time time not null,
  direction text not null check (direction in ('in', 'out', 'auto')),
  verification_method text not null,
  is_duplicate boolean not null default false,
  is_unmatched boolean not null default false,
  clock_skew_seconds int not null default 0,
  processing_note text,
  received_at timestamptz not null default now()
);

create table public.teacher_attendance_records (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  teacher_id uuid not null references public.teachers(id),
  attendance_date date not null,
  status public.teacher_attendance_status not null,
  check_in time,
  check_out time,
  source text not null check (source in ('biometric', 'manual', 'leave', 'system')),
  device_id uuid references public.biometric_devices(id),
  late_minutes int not null default 0,
  remarks text,
  corrected_by uuid references public.profiles(id),
  corrected_at timestamptz,
  version int not null default 1,
  updated_at timestamptz not null default now(),
  unique (teacher_id, attendance_date)
);

create table public.student_attendance_submissions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  class_id uuid not null references public.classes(id),
  section_id uuid not null references public.sections(id),
  attendance_date date not null,
  submitted_by_teacher_id uuid not null references public.teachers(id),
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  locked boolean not null default false,
  version int not null default 1,
  notes text,
  unique (section_id, attendance_date)
);

create table public.student_attendance_entries (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.student_attendance_submissions(id) on delete cascade,
  student_id uuid not null references public.students(id),
  attendance_date date not null,
  status public.student_attendance_status not null,
  marked_by_teacher_id uuid not null references public.teachers(id),
  remarks text,
  updated_at timestamptz not null default now(),
  unique (student_id, attendance_date)
);

create table public.leave_applications (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  teacher_id uuid not null references public.teachers(id),
  category public.leave_category not null,
  start_date date not null,
  end_date date not null,
  reason text not null,
  status public.leave_status not null default 'pending',
  admin_remarks text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table public.correction_requests (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  entity_type text not null check (entity_type in ('teacher_attendance', 'student_attendance')),
  entity_id uuid not null,
  previous_status text not null,
  new_status text not null,
  reason text not null,
  requested_by uuid not null references public.profiles(id),
  approved_by uuid references public.profiles(id),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  recipient_role text not null,
  recipient_user_id uuid references public.profiles(id),
  category text not null,
  severity text not null,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Immutable Audit Log
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  actor_id uuid references public.profiles(id),
  actor_role public.user_role,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  summary text not null,
  details jsonb,
  created_at timestamptz not null default now()
);

-- 3. Performance Indexes
create index idx_teacher_att_school_date on public.teacher_attendance_records(school_id, attendance_date, status);
create index idx_student_entries_date on public.student_attendance_entries(attendance_date, status);
create index idx_events_device_time on public.attendance_events(device_id, event_time_utc desc);
create index idx_audit_school_created on public.audit_logs(school_id, created_at desc);
create index idx_leaves_school_status on public.leave_applications(school_id, status);

-- 4. Immutability Triggers for raw events & audit logs
create or replace function public.prevent_mutation()
returns trigger language plpgsql as $$
begin
  raise exception 'Immutable table: % cannot be modified or deleted', tg_table_name;
end;
$$;

create trigger trg_immutable_events
  before update or delete on public.attendance_events
  for each row execute function public.prevent_mutation();

create trigger trg_immutable_audit
  before update or delete on public.audit_logs
  for each row execute function public.prevent_mutation();

-- 5. Helper Security Definer Functions for RLS (fixed search_path)
create or replace function public.current_school_id()
returns uuid language sql stable security definer set search_path = public as $$
  select school_id from public.profiles where id = auth.uid() and approval_status = 'approved';
$$;

create or replace function public.is_approved_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and approval_status = 'approved'
  );
$$;

create or replace function public.current_user_role()
returns public.user_role language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_user_approval_status()
returns public.approval_status language sql stable security definer set search_path = public as $$
  select approval_status from public.profiles where id = auth.uid();
$$;

-- 6. Row Level Security
alter table public.schools enable row level security;
alter table public.profiles enable row level security;
alter table public.teachers enable row level security;
alter table public.students enable row level security;
alter table public.classes enable row level security;
alter table public.sections enable row level security;
alter table public.class_assignments enable row level security;
alter table public.biometric_devices enable row level security;
alter table public.device_integrations enable row level security;
alter table public.attendance_events enable row level security;
alter table public.teacher_attendance_records enable row level security;
alter table public.student_attendance_submissions enable row level security;
alter table public.student_attendance_entries enable row level security;
alter table public.leave_applications enable row level security;
alter table public.correction_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- Schools: approved users read their school; admins update settings/branding
create policy schools_select_own on public.schools
  for select using (id = public.current_school_id());
create policy schools_admin_update on public.schools
  for update using (public.is_approved_admin() and id = public.current_school_id())
  with check (public.is_approved_admin() and id = public.current_school_id());

-- Profiles: users can read own profile; NEVER self-escalate role or approval_status (no recursion)
create policy profiles_read_own_or_admin on public.profiles
  for select using (id = auth.uid() or (public.is_approved_admin() and school_id = public.current_school_id()));

create policy profiles_update_safe_self on public.profiles
  for update using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = public.current_user_role()
    and approval_status = public.current_user_approval_status()
  );

-- Academic structure (classes, sections, assignments)
create policy classes_select_school on public.classes
  for select using (school_id = public.current_school_id());
create policy classes_admin_write on public.classes
  for all using (public.is_approved_admin() and school_id = public.current_school_id())
  with check (public.is_approved_admin() and school_id = public.current_school_id());

create policy sections_select_school on public.sections
  for select using (school_id = public.current_school_id());
create policy sections_admin_write on public.sections
  for all using (public.is_approved_admin() and school_id = public.current_school_id())
  with check (public.is_approved_admin() and school_id = public.current_school_id());

create policy class_assignments_select_school on public.class_assignments
  for select using (school_id = public.current_school_id());
create policy class_assignments_admin_write on public.class_assignments
  for all using (public.is_approved_admin() and school_id = public.current_school_id())
  with check (public.is_approved_admin() and school_id = public.current_school_id());

-- Teachers & Students
create policy teachers_select_school on public.teachers
  for select using (school_id = public.current_school_id());
create policy teachers_admin_write on public.teachers
  for all using (public.is_approved_admin() and school_id = public.current_school_id());

create policy students_select_school on public.students
  for select using (school_id = public.current_school_id());
create policy students_admin_write on public.students
  for all using (public.is_approved_admin() and school_id = public.current_school_id());

-- Device integrations locked exclusively to server-side service role (no client policies)
create policy devices_admin_manage on public.biometric_devices
  for all using (public.is_approved_admin() and school_id = public.current_school_id());

create policy events_admin_read on public.attendance_events
  for select using (public.is_approved_admin() and school_id = public.current_school_id());

-- Teacher attendance: admin manages all; teacher views own
create policy teacher_att_read on public.teacher_attendance_records
  for select using (
    school_id = public.current_school_id()
    and (
      public.is_approved_admin()
      or teacher_id = (select id from public.teachers where profile_id = auth.uid())
    )
  );
create policy teacher_att_admin_write on public.teacher_attendance_records
  for all using (public.is_approved_admin() and school_id = public.current_school_id());

-- Student attendance submissions: scoped read/insert/update for authorized teachers & admins
create policy student_sub_select_school on public.student_attendance_submissions
  for select using (
    school_id = public.current_school_id()
    and (
      public.is_approved_admin()
      or exists (
        select 1 from public.class_assignments ca
        join public.teachers t on t.id = ca.teacher_id
        where t.profile_id = auth.uid()
          and ca.section_id = student_attendance_submissions.section_id
      )
    )
  );

create policy student_sub_write_authorized on public.student_attendance_submissions
  for insert with check (
    school_id = public.current_school_id()
    and (
      public.is_approved_admin()
      or exists (
        select 1 from public.class_assignments ca
        join public.teachers t on t.id = ca.teacher_id
        where t.profile_id = auth.uid()
          and ca.section_id = student_attendance_submissions.section_id
          and (ca.is_class_teacher or ca.can_mark_attendance)
      )
    )
  );

create policy student_sub_update_authorized on public.student_attendance_submissions
  for update using (
    school_id = public.current_school_id()
    and (
      public.is_approved_admin()
      or (
        locked = false
        and exists (
          select 1 from public.class_assignments ca
          join public.teachers t on t.id = ca.teacher_id
          where t.profile_id = auth.uid()
            and ca.section_id = student_attendance_submissions.section_id
            and (ca.is_class_teacher or ca.can_mark_attendance)
        )
      )
    )
  )
  with check (
    school_id = public.current_school_id()
    and (
      public.is_approved_admin()
      or exists (
        select 1 from public.class_assignments ca
        join public.teachers t on t.id = ca.teacher_id
        where t.profile_id = auth.uid()
          and ca.section_id = student_attendance_submissions.section_id
          and (ca.is_class_teacher or ca.can_mark_attendance)
      )
    )
  );

-- Student attendance entries: inherit access from parent submission
create policy student_entries_select on public.student_attendance_entries
  for select using (
    exists (
      select 1 from public.student_attendance_submissions sub
      where sub.id = student_attendance_entries.submission_id
        and sub.school_id = public.current_school_id()
    )
  );

create policy student_entries_write_authorized on public.student_attendance_entries
  for all using (
    exists (
      select 1 from public.student_attendance_submissions sub
      where sub.id = student_attendance_entries.submission_id
        and sub.school_id = public.current_school_id()
        and (
          public.is_approved_admin()
          or (
            sub.locked = false
            and exists (
              select 1 from public.class_assignments ca
              join public.teachers t on t.id = ca.teacher_id
              where t.profile_id = auth.uid()
                and ca.section_id = sub.section_id
                and (ca.is_class_teacher or ca.can_mark_attendance)
            )
          )
        )
    )
  );

-- Correction requests: teachers view/create own; admins review all
create policy corrections_select on public.correction_requests
  for select using (
    school_id = public.current_school_id()
    and (public.is_approved_admin() or requested_by = auth.uid())
  );
create policy corrections_insert_self on public.correction_requests
  for insert with check (
    school_id = public.current_school_id()
    and requested_by = auth.uid()
  );
create policy corrections_admin_update on public.correction_requests
  for update using (public.is_approved_admin() and school_id = public.current_school_id());

-- Notifications: recipient or role scoped; users can mark read
create policy notifications_select_scoped on public.notifications
  for select using (
    school_id = public.current_school_id()
    and (
      recipient_user_id = auth.uid()
      or recipient_role = 'all'
      or (recipient_role = 'admin' and public.is_approved_admin())
      or (recipient_role = 'teacher' and public.current_user_role() = 'teacher')
    )
  );
create policy notifications_update_read on public.notifications
  for update using (
    school_id = public.current_school_id()
    and (
      recipient_user_id = auth.uid()
      or (recipient_role = 'admin' and public.is_approved_admin())
      or (recipient_role = 'teacher' and public.current_user_role() = 'teacher')
      or recipient_role = 'all'
    )
  );

-- Leaves: teachers view/create own; admins review all
create policy leaves_select on public.leave_applications
  for select using (
    school_id = public.current_school_id()
    and (
      public.is_approved_admin()
      or teacher_id = (select id from public.teachers where profile_id = auth.uid())
    )
  );
create policy leaves_insert_self on public.leave_applications
  for insert with check (
    school_id = public.current_school_id()
    and teacher_id = (select id from public.teachers where profile_id = auth.uid())
  );
create policy leaves_admin_update on public.leave_applications
  for update using (public.is_approved_admin() and school_id = public.current_school_id());

-- Audit logs: readable by approved admins only; insert via RPC/server
create policy audit_admin_read on public.audit_logs
  for select using (public.is_approved_admin() and school_id = public.current_school_id());
