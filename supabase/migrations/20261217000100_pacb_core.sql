create extension if not exists pgcrypto;

create table if not exists public.users (
  user_id uuid primary key,
  name text not null,
  email_or_phone text not null unique,
  role text not null,
  scope text not null,
  status text not null,
  password_hash text not null,
  approved_by text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.applications (
  application_id uuid primary key,
  school text not null,
  full_name text not null,
  father_name text not null default '',
  mother_name text not null default '',
  date_of_birth text not null default '',
  gender text not null default '',
  aadhar_number text not null default '',
  caste_category text not null default '',
  class_of_admission text not null,
  stream text not null default '',
  subjects text not null default '',
  phone text not null,
  father_income text not null default '',
  mother_income text not null default '',
  transport text not null default 'No',
  hostel text not null default 'No',
  payment_method text not null default '',
  utr_reference text not null default '',
  document_links text not null default '',
  status text not null default 'Pending',
  submitted_at timestamptz not null default now(),
  email text not null default '',
  address text not null default '',
  pin_code text not null default ''
);

create table if not exists public.application_details (
  application_id uuid primary key references public.applications(application_id) on delete cascade,
  last_institute text not null default '',
  examination_name text not null default '',
  board text not null default '',
  year text not null default '',
  roll_number text not null default '',
  english_marks text not null default '',
  mil_marks text not null default '',
  mathematics_marks text not null default '',
  science_marks text not null default '',
  social_science_marks text not null default '',
  elective_subject text not null default '',
  elective_marks text not null default '',
  average_marks text not null default ''
);

create table if not exists public.fee_structures (
  fee_id uuid primary key,
  scope text not null,
  class_name text not null,
  admission_fee numeric(12,2) not null default 0,
  monthly_fee numeric(12,2) not null default 0,
  yearly_fee numeric(12,2) not null default 0,
  breakdown_json jsonb not null default '{}'::jsonb,
  updated_by text not null default '',
  updated_at timestamptz not null default now(),
  installment1 text not null default '',
  installment2 text not null default '',
  installment3 text not null default '',
  instrument text not null default '',
  unique(scope, class_name)
);

create table if not exists public.news (
  news_id uuid primary key,
  title text not null,
  description text not null default '',
  date text not null,
  link text not null default '',
  image text not null default '',
  label text not null default '',
  category text not null default 'All',
  status text not null default 'Active',
  created_by text not null default '',
  content text not null default '',
  scope text not null default 'All',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.news add column if not exists content text not null default '';
alter table public.news add column if not exists scope text not null default 'All';

create table if not exists public.feature_flags (
  feature_key text not null,
  scope text not null,
  enabled boolean not null default false,
  updated_by text not null default '',
  updated_at timestamptz not null default now(),
  primary key(feature_key, scope)
);

create table if not exists public.payments (
  payment_id uuid primary key,
  application_id text not null default '',
  student_id text not null default '',
  scope text not null,
  type text not null,
  amount numeric(12,2) not null default 0,
  due_date text not null default '',
  paid_at text not null default '',
  method text not null default '',
  utr_reference text not null default '',
  status text not null default 'Pending',
  approved_by text not null default '',
  statement_link text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.student_records (
  student_id uuid primary key,
  application_id text not null default '',
  user_id text not null default '',
  school text not null,
  full_name text not null,
  father_name text not null default '',
  class_of_admission text not null,
  stream text not null default '',
  section text not null default '',
  roll_number text not null default '',
  phone text not null default '',
  status text not null default 'Active',
  admission_fee text not null default '',
  monthly_fee text not null default '',
  yearly_fee text not null default '',
  created_at timestamptz not null default now(),
  installment1 text not null default '',
  installment2 text not null default '',
  installment3 text not null default ''
);

create table if not exists public.subjects (
  subject_id uuid primary key,
  scope text not null,
  class_name text not null,
  subject_name text not null,
  created_by text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.timetables (
  timetable_id uuid primary key,
  scope text not null,
  class_name text not null,
  section text not null default '',
  day text not null,
  period text not null,
  subject text not null,
  teacher_id text not null default '',
  created_by text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.leave_applications (
  leave_id uuid primary key,
  teacher_id text not null,
  scope text not null,
  from_date text not null,
  to_date text not null,
  reason text not null default '',
  status text not null default 'Pending',
  decided_by text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.promotions (
  promotion_id uuid primary key,
  student_id text not null,
  scope text not null,
  from_class text not null,
  to_class text not null,
  from_year text not null,
  to_year text not null,
  action text not null,
  created_by text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.bank_statements (
  statement_id uuid primary key,
  scope text not null,
  file_link text not null,
  uploaded_by text not null,
  uploaded_at timestamptz not null default now()
);

create table if not exists public.catalog_items (
  item_id uuid primary key,
  scope text not null,
  category text not null,
  title text not null,
  description text not null default '',
  price numeric(12,2) not null default 0,
  stock integer not null default 0,
  image text not null default '',
  status text not null default 'Active',
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.marketplace_orders (
  order_id uuid primary key,
  scope text not null,
  item_id text not null,
  item_title text not null,
  quantity integer not null,
  unit_price numeric(12,2) not null,
  total_amount numeric(12,2) not null,
  customer_name text not null,
  email text not null default '',
  phone text not null,
  address text not null,
  status text not null default 'Pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  fulfilled_by text not null default ''
);

create table if not exists public.print_requests (
  request_id uuid primary key,
  scope text not null,
  book_title text not null,
  author text not null default '',
  description text not null default '',
  quantity integer not null,
  contact_name text not null,
  email text not null default '',
  phone text not null,
  address text not null,
  file_link text not null default '',
  status text not null default 'Pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  handled_by text not null default ''
);

alter table public.users enable row level security;
alter table public.applications enable row level security;
alter table public.application_details enable row level security;
alter table public.fee_structures enable row level security;
alter table public.news enable row level security;
alter table public.feature_flags enable row level security;
alter table public.payments enable row level security;
alter table public.student_records enable row level security;
alter table public.subjects enable row level security;
alter table public.timetables enable row level security;
alter table public.leave_applications enable row level security;
alter table public.promotions enable row level security;
alter table public.bank_statements enable row level security;
alter table public.catalog_items enable row level security;
alter table public.marketplace_orders enable row level security;
alter table public.print_requests enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'pacb-files',
  'pacb-files',
  false,
  31457280,
  array['application/pdf','image/jpeg','image/png','image/webp','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
