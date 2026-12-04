-- ============================================================================
-- Tutorial College Manager - Multi-Tenant Supabase Postgres Schema (Step C)
-- ============================================================================
-- Rules enforced at the database layer:
--   1. Every tenant table has `college_id uuid NOT NULL`.
--   2. Every parent table has `UNIQUE (college_id, id)` and every child table
--      uses composite foreign keys `(college_id, parent_id)` so cross-college
--      references are impossible.
--   3. All money columns use `numeric(12,2)`; all month columns use `date`
--      constrained to the 1st of the month.
--   4. `students.joined_at` is immutable via BEFORE UPDATE trigger.
--   5. `sessions` enforces a btree_gist exclusion constraint preventing
--      overlapping scheduled/held sessions for the same teacher.
--   6. Every query path is indexed with `college_id` first.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ----------------------------------------------------------------------------
-- Shared Trigger Functions
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_student_joined_at_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.joined_at IS DISTINCT FROM OLD.joined_at THEN
    RAISE EXCEPTION 'students.joined_at is immutable and cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- Platform & Tenant Core Tables
-- ----------------------------------------------------------------------------
CREATE TABLE public.colleges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  timezone text NOT NULL DEFAULT 'Asia/Colombo',
  address text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  logo_path text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.platform_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  college_id uuid NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'teacher')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, college_id, role),
  UNIQUE (college_id, id)
);

-- ----------------------------------------------------------------------------
-- Academic Setup Tables (per college)
-- ----------------------------------------------------------------------------
CREATE TABLE public.academic_years (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  label text NOT NULL,
  is_active boolean NOT NULL DEFAULT false,
  finished boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, id),
  UNIQUE (college_id, label)
);

CREATE TABLE public.grades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  number integer NOT NULL CHECK (number BETWEEN 1 AND 13),
  name text NOT NULL,
  hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, id),
  UNIQUE (college_id, number)
);

CREATE TABLE public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  name text NOT NULL,
  hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, id),
  UNIQUE (college_id, name)
);

-- ----------------------------------------------------------------------------
-- Teachers & Students (permanent per college)
-- ----------------------------------------------------------------------------
CREATE TABLE public.teachers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL DEFAULT '',
  bio text NOT NULL DEFAULT '',
  photo_path text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, id),
  UNIQUE (college_id, user_id)
);

CREATE TABLE public.teacher_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL,
  teacher_id uuid NOT NULL,
  subject_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, teacher_id, subject_id),
  FOREIGN KEY (college_id, teacher_id) REFERENCES public.teachers(college_id, id) ON DELETE CASCADE,
  FOREIGN KEY (college_id, subject_id) REFERENCES public.subjects(college_id, id) ON DELETE CASCADE
);

CREATE TABLE public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  school text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  guardian_name text NOT NULL,
  guardian_phone text NOT NULL,
  phone text,
  joined_at timestamptz NOT NULL DEFAULT now(),
  admission_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (admission_amount >= 0),
  admission_status text NOT NULL DEFAULT 'unpaid' CHECK (admission_status IN ('unpaid', 'paid', 'not_applicable')),
  admission_method text CHECK (admission_method IN ('cash', 'bank')),
  admission_paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, id)
);

CREATE TRIGGER trg_students_immutable_joined_at
  BEFORE UPDATE ON public.students
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_student_joined_at_change();

CREATE TABLE public.student_years (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL,
  year_id uuid NOT NULL,
  student_id uuid NOT NULL,
  grade_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'finished')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, id),
  UNIQUE (college_id, year_id, student_id),
  FOREIGN KEY (college_id, year_id) REFERENCES public.academic_years(college_id, id) ON DELETE CASCADE,
  FOREIGN KEY (college_id, student_id) REFERENCES public.students(college_id, id) ON DELETE CASCADE,
  FOREIGN KEY (college_id, grade_id) REFERENCES public.grades(college_id, id) ON DELETE RESTRICT
);

-- ----------------------------------------------------------------------------
-- Classes, Terms & Enrolments
-- ----------------------------------------------------------------------------
CREATE TABLE public.classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL,
  year_id uuid NOT NULL,
  grade_id uuid NOT NULL,
  subject_id uuid NOT NULL,
  teacher_id uuid NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, id),
  UNIQUE (college_id, year_id, grade_id, subject_id),
  FOREIGN KEY (college_id, year_id) REFERENCES public.academic_years(college_id, id) ON DELETE CASCADE,
  FOREIGN KEY (college_id, grade_id) REFERENCES public.grades(college_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (college_id, subject_id) REFERENCES public.subjects(college_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (college_id, teacher_id) REFERENCES public.teachers(college_id, id) ON DELETE RESTRICT
);

CREATE TABLE public.class_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL,
  class_id uuid NOT NULL,
  effective_from date NOT NULL CHECK (date_trunc('month', effective_from)::date = effective_from),
  monthly_fee numeric(12,2) NOT NULL CHECK (monthly_fee >= 0),
  teacher_share numeric(12,2) NOT NULL CHECK (teacher_share >= 0 AND teacher_share <= monthly_fee),
  required_sessions integer NOT NULL DEFAULT 8 CHECK (required_sessions > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, id),
  UNIQUE (college_id, class_id, effective_from),
  FOREIGN KEY (college_id, class_id) REFERENCES public.classes(college_id, id) ON DELETE CASCADE
);

CREATE TABLE public.enrolments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL,
  class_id uuid NOT NULL,
  student_id uuid NOT NULL,
  joined_month date NOT NULL CHECK (date_trunc('month', joined_month)::date = joined_month),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, id),
  UNIQUE (college_id, class_id, student_id),
  FOREIGN KEY (college_id, class_id) REFERENCES public.classes(college_id, id) ON DELETE CASCADE,
  FOREIGN KEY (college_id, student_id) REFERENCES public.students(college_id, id) ON DELETE CASCADE
);

-- ----------------------------------------------------------------------------
-- Timetable Slots, Sessions & Correction Requests
-- ----------------------------------------------------------------------------
CREATE TABLE public.slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL,
  class_id uuid NOT NULL,
  weekday smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time time NOT NULL,
  end_time time NOT NULL CHECK (end_time > start_time),
  valid_from date NOT NULL,
  valid_to date NOT NULL CHECK (valid_to >= valid_from),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, id),
  FOREIGN KEY (college_id, class_id) REFERENCES public.classes(college_id, id) ON DELETE CASCADE
);

CREATE TABLE public.sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL,
  class_id uuid NOT NULL,
  teacher_id uuid NOT NULL,
  slot_id uuid,
  session_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL CHECK (end_time > start_time),
  type text NOT NULL DEFAULT 'regular' CHECK (type IN ('regular', 'makeup')),
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'held', 'missed', 'not_completed')),
  counts_for_month date NOT NULL CHECK (date_trunc('month', counts_for_month)::date = counts_for_month),
  marked_at timestamptz,
  marked_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, id),
  FOREIGN KEY (college_id, class_id) REFERENCES public.classes(college_id, id) ON DELETE CASCADE,
  FOREIGN KEY (college_id, teacher_id) REFERENCES public.teachers(college_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (college_id, slot_id) REFERENCES public.slots(college_id, id) ON DELETE SET NULL,
  CONSTRAINT sessions_no_teacher_overlap EXCLUDE USING gist (
    college_id WITH =,
    teacher_id WITH =,
    tsrange((session_date + start_time), (session_date + end_time), '[)') WITH &&
  ) WHERE (status IN ('scheduled', 'held'))
);

CREATE TABLE public.correction_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL,
  session_id uuid NOT NULL,
  teacher_id uuid NOT NULL,
  requested_status text NOT NULL CHECK (requested_status IN ('held', 'missed')),
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  resolved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, id),
  FOREIGN KEY (college_id, session_id) REFERENCES public.sessions(college_id, id) ON DELETE CASCADE,
  FOREIGN KEY (college_id, teacher_id) REFERENCES public.teachers(college_id, id) ON DELETE CASCADE
);

-- ----------------------------------------------------------------------------
-- Fees, Invoices, Salary Records & Counters
-- ----------------------------------------------------------------------------
CREATE TABLE public.fee_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL,
  student_id uuid NOT NULL,
  class_id uuid NOT NULL,
  month date NOT NULL CHECK (date_trunc('month', month)::date = month),
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  teacher_share numeric(12,2) NOT NULL CHECK (teacher_share >= 0 AND teacher_share <= amount),
  status text NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'paid')),
  method text CHECK (method IN ('cash', 'bank')),
  paid_at timestamptz,
  receipt_no text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, id),
  UNIQUE (college_id, student_id, class_id, month),
  FOREIGN KEY (college_id, student_id) REFERENCES public.students(college_id, id) ON DELETE CASCADE,
  FOREIGN KEY (college_id, class_id) REFERENCES public.classes(college_id, id) ON DELETE CASCADE
);

CREATE TABLE public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL,
  invoice_no text NOT NULL,
  teacher_id uuid NOT NULL,
  month date NOT NULL CHECK (date_trunc('month', month)::date = month),
  total numeric(12,2) NOT NULL CHECK (total >= 0),
  deposit_date date NOT NULL,
  method text NOT NULL CHECK (method IN ('bank', 'cash', 'cheque')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, id),
  UNIQUE (college_id, invoice_no),
  FOREIGN KEY (college_id, teacher_id) REFERENCES public.teachers(college_id, id) ON DELETE RESTRICT
);

CREATE TABLE public.invoice_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL,
  invoice_id uuid NOT NULL,
  class_id uuid NOT NULL,
  student_count integer NOT NULL DEFAULT 0 CHECK (student_count >= 0),
  sessions_held integer NOT NULL DEFAULT 0 CHECK (sessions_held >= 0),
  sessions_required integer NOT NULL DEFAULT 0 CHECK (sessions_required >= 0),
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, id),
  FOREIGN KEY (college_id, invoice_id) REFERENCES public.invoices(college_id, id) ON DELETE CASCADE,
  FOREIGN KEY (college_id, class_id) REFERENCES public.classes(college_id, id) ON DELETE RESTRICT
);

CREATE TABLE public.salary_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL,
  teacher_id uuid NOT NULL,
  class_id uuid NOT NULL,
  month date NOT NULL CHECK (date_trunc('month', month)::date = month),
  student_count integer NOT NULL DEFAULT 0 CHECK (student_count >= 0),
  amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  required integer NOT NULL DEFAULT 8 CHECK (required > 0),
  held integer NOT NULL DEFAULT 0 CHECK (held >= 0),
  status text NOT NULL DEFAULT 'on_hold' CHECK (status IN ('on_hold', 'ready', 'paid')),
  invoice_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, id),
  UNIQUE (college_id, teacher_id, class_id, month),
  FOREIGN KEY (college_id, teacher_id) REFERENCES public.teachers(college_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (college_id, class_id) REFERENCES public.classes(college_id, id) ON DELETE CASCADE,
  FOREIGN KEY (college_id, invoice_id) REFERENCES public.invoices(college_id, id) ON DELETE SET NULL
);

CREATE TABLE public.counters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  kind text NOT NULL,
  scope text NOT NULL,
  value bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, kind, scope)
);

-- ----------------------------------------------------------------------------
-- Notifications, Push Subscriptions & Audit Log
-- ----------------------------------------------------------------------------
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  link text NOT NULL DEFAULT '/',
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  keys jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  who text NOT NULL,
  action text NOT NULL,
  before jsonb,
  after jsonb,
  at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- Updated-at Triggers
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'colleges', 'profiles', 'platform_admins', 'memberships',
    'academic_years', 'grades', 'subjects', 'teachers', 'teacher_subjects',
    'students', 'student_years', 'classes', 'class_terms', 'enrolments',
    'slots', 'sessions', 'correction_requests', 'fee_records', 'invoices',
    'invoice_lines', 'salary_records', 'counters', 'notifications',
    'push_subscriptions', 'audit_log'
  ]
  LOOP
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- ----------------------------------------------------------------------------
-- Indexes (college_id ALWAYS first on every tenant query path)
-- ----------------------------------------------------------------------------
CREATE INDEX idx_memberships_college_user ON public.memberships (college_id, user_id, active);
CREATE INDEX idx_memberships_user_active ON public.memberships (user_id, active, college_id);
CREATE INDEX idx_academic_years_college_active ON public.academic_years (college_id, is_active);
CREATE INDEX idx_grades_college_number ON public.grades (college_id, number);
CREATE INDEX idx_subjects_college_name ON public.subjects (college_id, name);
CREATE INDEX idx_teachers_college_active ON public.teachers (college_id, active);
CREATE INDEX idx_students_college_name ON public.students (college_id, full_name);
CREATE INDEX idx_student_years_college_year_grade ON public.student_years (college_id, year_id, grade_id, status);
CREATE INDEX idx_classes_college_year_teacher ON public.classes (college_id, year_id, teacher_id);
CREATE INDEX idx_class_terms_college_class_eff ON public.class_terms (college_id, class_id, effective_from DESC);
CREATE INDEX idx_enrolments_college_class ON public.enrolments (college_id, class_id, student_id);
CREATE INDEX idx_enrolments_college_student ON public.enrolments (college_id, student_id);
CREATE INDEX idx_slots_college_class_weekday ON public.slots (college_id, class_id, weekday);
CREATE INDEX idx_sessions_college_teacher_date ON public.sessions (college_id, teacher_id, session_date);
CREATE INDEX idx_sessions_college_status_date ON public.sessions (college_id, status, session_date);
CREATE INDEX idx_sessions_college_class_month ON public.sessions (college_id, class_id, counts_for_month, status);
CREATE INDEX idx_correction_req_college_status ON public.correction_requests (college_id, status, created_at DESC);
CREATE INDEX idx_fee_records_college_month_status ON public.fee_records (college_id, month, status);
CREATE INDEX idx_fee_records_college_class_month ON public.fee_records (college_id, class_id, month);
CREATE INDEX idx_fee_records_college_receipt ON public.fee_records (college_id, receipt_no) WHERE receipt_no IS NOT NULL;
CREATE INDEX idx_salary_records_college_month_teacher ON public.salary_records (college_id, month, teacher_id);
CREATE INDEX idx_invoices_college_month_teacher ON public.invoices (college_id, month, teacher_id);
CREATE INDEX idx_invoice_lines_college_invoice ON public.invoice_lines (college_id, invoice_id);
CREATE INDEX idx_notifications_college_user_unread ON public.notifications (college_id, user_id, read_at, created_at DESC);
CREATE INDEX idx_push_subs_college_user ON public.push_subscriptions (college_id, user_id);
CREATE INDEX idx_audit_log_college_at ON public.audit_log (college_id, at DESC);

-- ----------------------------------------------------------------------------
-- Seed Helper: create_college_defaults(college_id)
-- Seeds Grades 1 to 13 idempotently for a newly created college.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_college_defaults(p_college_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  g integer;
BEGIN
  FOR g IN 1..13 LOOP
    INSERT INTO public.grades (college_id, number, name, hidden)
    VALUES (
      p_college_id,
      g,
      format('Grade %s', lpad(g::text, 2, '0')),
      false
    )
    ON CONFLICT (college_id, number) DO NOTHING;
  END LOOP;
END;
$$;
