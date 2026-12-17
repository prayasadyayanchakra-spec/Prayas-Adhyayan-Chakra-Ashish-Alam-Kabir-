alter table public.users
  add column if not exists salary numeric(12,2) not null default 0;

alter table public.student_records
  alter column student_id type text using student_id::text;

create table if not exists public.attendance (
  attendance_id uuid primary key,
  student_id text not null,
  application_id text not null,
  scope text not null,
  class_name text not null,
  section text not null default '',
  attendance_date date not null,
  status text not null check (status in ('Present', 'Absent', 'Late', 'Excused')),
  marked_by text not null,
  created_at timestamptz not null default now(),
  unique(student_id, attendance_date)
);

create table if not exists public.expenses (
  expense_id uuid primary key,
  scope text not null,
  class_name text not null default '',
  category text not null,
  description text not null default '',
  amount numeric(12,2) not null check (amount >= 0),
  payment_method text not null check (payment_method in ('Cash', 'Bank')),
  expense_date date not null,
  status text not null default 'Active',
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.school_notifications (
  notification_id uuid primary key,
  scope text not null,
  title text not null,
  description text not null default '',
  date date not null,
  link text not null default '',
  status text not null default 'Active',
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.staff_records (
  staff_id uuid primary key,
  scope text not null,
  name text not null,
  position text not null,
  salary numeric(12,2) not null default 0 check (salary >= 0),
  phone text not null default '',
  status text not null default 'Active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payroll_payments (
  payroll_id uuid primary key,
  staff_id text not null,
  scope text not null,
  pay_period text not null,
  amount numeric(12,2) not null check (amount >= 0),
  payment_method text not null check (payment_method in ('Cash', 'Bank')),
  paid_at date not null,
  reference text not null default '',
  recorded_by text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.exams (
  exam_id uuid primary key,
  scope text not null,
  class_name text not null,
  title text not null,
  academic_year text not null,
  term text not null default '',
  exam_date date not null,
  created_by text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.marks (
  mark_id uuid primary key,
  exam_id text not null,
  student_id text not null,
  subject text not null,
  max_marks numeric(8,2) not null check (max_marks > 0),
  marks_obtained numeric(8,2) not null check (marks_obtained >= 0 and marks_obtained <= max_marks),
  remarks text not null default '',
  updated_by text not null,
  updated_at timestamptz not null default now(),
  unique(exam_id, student_id, subject)
);

alter table public.attendance enable row level security;
alter table public.expenses enable row level security;
alter table public.school_notifications enable row level security;
alter table public.staff_records enable row level security;
alter table public.payroll_payments enable row level security;
alter table public.exams enable row level security;
alter table public.marks enable row level security;

create index if not exists attendance_scope_date_idx on public.attendance(scope, attendance_date);
create index if not exists expenses_scope_date_idx on public.expenses(scope, expense_date);
create index if not exists notifications_scope_date_idx on public.school_notifications(scope, date);
create index if not exists staff_scope_status_idx on public.staff_records(scope, status);
create index if not exists payroll_scope_date_idx on public.payroll_payments(scope, paid_at);
create index if not exists exams_scope_class_idx on public.exams(scope, class_name, exam_date);
create index if not exists marks_exam_student_idx on public.marks(exam_id, student_id);
