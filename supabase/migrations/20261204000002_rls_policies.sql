-- ============================================================================
-- Tutorial College Manager - Multi-Tenant RLS Policies, Views & Storage (Step D)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Security Definer Helper Functions (fixed search_path)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.platform_admins pa
    WHERE pa.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_member(
  p_college_id uuid,
  p_roles text[] DEFAULT ARRAY['owner', 'teacher']
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.memberships m
    JOIN public.colleges c ON c.id = m.college_id
    WHERE m.user_id = auth.uid()
      AND m.college_id = p_college_id
      AND m.active = true
      AND c.status = 'active'
      AND m.role = ANY(p_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_owner(p_college_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT public.is_member(p_college_id, ARRAY['owner']);
$$;

CREATE OR REPLACE FUNCTION public.my_teacher_id(p_college_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT t.id
  FROM public.teachers t
  JOIN public.colleges c ON c.id = t.college_id
  WHERE t.college_id = p_college_id
    AND t.user_id = auth.uid()
    AND t.active = true
    AND c.status = 'active'
  LIMIT 1;
$$;

-- ----------------------------------------------------------------------------
-- 2. Enable RLS on EVERY Table in public Schema
-- ----------------------------------------------------------------------------
ALTER TABLE public.colleges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrolments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.correction_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 3. RLS Policies
-- ----------------------------------------------------------------------------

-- colleges: super admin full access; members read only their own active college
CREATE POLICY colleges_super_admin_all ON public.colleges
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

CREATE POLICY colleges_member_select ON public.colleges
  FOR SELECT TO authenticated
  USING (public.is_member(id));

-- profiles: user reads own only; writes via service layer only
CREATE POLICY profiles_self_select ON public.profiles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin());

-- platform_admins: super admin read only
CREATE POLICY platform_admins_self_select ON public.platform_admins
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND public.is_super_admin());

-- memberships: user reads own; owner reads own college; super admin full access
CREATE POLICY memberships_self_select ON public.memberships
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY memberships_owner_select ON public.memberships
  FOR SELECT TO authenticated
  USING (public.is_owner(college_id));

CREATE POLICY memberships_super_admin_all ON public.memberships
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- academic_years: owner full; active members read
CREATE POLICY academic_years_owner_all ON public.academic_years
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

CREATE POLICY academic_years_member_select ON public.academic_years
  FOR SELECT TO authenticated
  USING (public.is_member(college_id));

-- grades: owner full; active members read
CREATE POLICY grades_owner_all ON public.grades
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

CREATE POLICY grades_member_select ON public.grades
  FOR SELECT TO authenticated
  USING (public.is_member(college_id));

-- subjects: owner full; active members read
CREATE POLICY subjects_owner_all ON public.subjects
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

CREATE POLICY subjects_member_select ON public.subjects
  FOR SELECT TO authenticated
  USING (public.is_member(college_id));

-- teachers: owner full; teacher reads ONLY own record (super_admin denied)
CREATE POLICY teachers_owner_all ON public.teachers
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

CREATE POLICY teachers_self_select ON public.teachers
  FOR SELECT TO authenticated
  USING (public.is_member(college_id, ARRAY['teacher']) AND user_id = auth.uid());

-- teacher_subjects: owner full; teacher reads own assignments
CREATE POLICY teacher_subjects_owner_all ON public.teacher_subjects
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

CREATE POLICY teacher_subjects_self_select ON public.teacher_subjects
  FOR SELECT TO authenticated
  USING (public.is_member(college_id, ARRAY['teacher']) AND teacher_id = public.my_teacher_id(college_id));

-- students: owner full (joined_at immutable via trigger); teacher & super_admin denied direct access
CREATE POLICY students_owner_all ON public.students
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

-- student_years: owner full only
CREATE POLICY student_years_owner_all ON public.student_years
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

-- classes: owner full; teacher reads own classes only
CREATE POLICY classes_owner_all ON public.classes
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

CREATE POLICY classes_teacher_select ON public.classes
  FOR SELECT TO authenticated
  USING (public.is_member(college_id, ARRAY['teacher']) AND teacher_id = public.my_teacher_id(college_id));

-- class_terms: owner full only (teachers never see fee terms)
CREATE POLICY class_terms_owner_all ON public.class_terms
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

-- enrolments: owner full; teacher reads enrolments of own classes only
CREATE POLICY enrolments_owner_all ON public.enrolments
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

CREATE POLICY enrolments_teacher_select ON public.enrolments
  FOR SELECT TO authenticated
  USING (
    public.is_member(college_id, ARRAY['teacher'])
    AND EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.college_id = enrolments.college_id
        AND c.id = enrolments.class_id
        AND c.teacher_id = public.my_teacher_id(enrolments.college_id)
    )
  );

-- slots: owner full; teacher reads slots of own classes only
CREATE POLICY slots_owner_all ON public.slots
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

CREATE POLICY slots_teacher_select ON public.slots
  FOR SELECT TO authenticated
  USING (
    public.is_member(college_id, ARRAY['teacher'])
    AND EXISTS (
      SELECT 1 FROM public.classes c
      WHERE c.college_id = slots.college_id
        AND c.id = slots.class_id
        AND c.teacher_id = public.my_teacher_id(slots.college_id)
    )
  );

-- sessions: owner full; teacher reads own sessions only (writes go through API)
CREATE POLICY sessions_owner_all ON public.sessions
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

CREATE POLICY sessions_teacher_select ON public.sessions
  FOR SELECT TO authenticated
  USING (public.is_member(college_id, ARRAY['teacher']) AND teacher_id = public.my_teacher_id(college_id));

-- correction_requests: owner full; teacher reads own requests only
CREATE POLICY correction_requests_owner_all ON public.correction_requests
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

CREATE POLICY correction_requests_teacher_select ON public.correction_requests
  FOR SELECT TO authenticated
  USING (public.is_member(college_id, ARRAY['teacher']) AND teacher_id = public.my_teacher_id(college_id));

-- fee_records: strictly owner only (teachers and super_admin NEVER see fee_records)
CREATE POLICY fee_records_owner_all ON public.fee_records
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

-- salary_records: owner full; teacher reads own salary records only
CREATE POLICY salary_records_owner_all ON public.salary_records
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

CREATE POLICY salary_records_teacher_select ON public.salary_records
  FOR SELECT TO authenticated
  USING (public.is_member(college_id, ARRAY['teacher']) AND teacher_id = public.my_teacher_id(college_id));

-- invoices: owner full; teacher reads own invoices only
CREATE POLICY invoices_owner_all ON public.invoices
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

CREATE POLICY invoices_teacher_select ON public.invoices
  FOR SELECT TO authenticated
  USING (public.is_member(college_id, ARRAY['teacher']) AND teacher_id = public.my_teacher_id(college_id));

-- invoice_lines: owner full; teacher reads lines of own invoices only
CREATE POLICY invoice_lines_owner_all ON public.invoice_lines
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

CREATE POLICY invoice_lines_teacher_select ON public.invoice_lines
  FOR SELECT TO authenticated
  USING (
    public.is_member(college_id, ARRAY['teacher'])
    AND EXISTS (
      SELECT 1 FROM public.invoices inv
      WHERE inv.college_id = invoice_lines.college_id
        AND inv.id = invoice_lines.invoice_id
        AND inv.teacher_id = public.my_teacher_id(invoice_lines.college_id)
    )
  );

-- counters: owner full only
CREATE POLICY counters_owner_all ON public.counters
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

-- notifications: owner full for college; user reads own notifications
CREATE POLICY notifications_owner_all ON public.notifications
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

CREATE POLICY notifications_self_select ON public.notifications
  FOR SELECT TO authenticated
  USING (public.is_member(college_id) AND user_id = auth.uid());

-- push_subscriptions: user reads own subscriptions; owner manages college subscriptions
CREATE POLICY push_subscriptions_self_select ON public.push_subscriptions
  FOR SELECT TO authenticated
  USING (public.is_member(college_id) AND user_id = auth.uid());

CREATE POLICY push_subscriptions_owner_all ON public.push_subscriptions
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

-- audit_log: owner full for college; super_admin reads platform/college audit logs
CREATE POLICY audit_log_owner_all ON public.audit_log
  FOR ALL TO authenticated
  USING (public.is_owner(college_id))
  WITH CHECK (public.is_owner(college_id));

CREATE POLICY audit_log_super_admin_select ON public.audit_log
  FOR SELECT TO authenticated
  USING (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 4. Scoped Views (Teacher Roster without Fee/Admission Columns + Super Admin Counts)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.teacher_class_students AS
SELECT
  e.college_id,
  e.class_id,
  e.student_id,
  s.full_name,
  s.school,
  s.guardian_name,
  s.guardian_phone,
  e.joined_month
FROM public.enrolments e
JOIN public.classes c
  ON c.college_id = e.college_id
 AND c.id = e.class_id
JOIN public.students s
  ON s.college_id = e.college_id
 AND s.id = e.student_id
WHERE (
  public.is_owner(e.college_id)
  OR (
    public.is_member(e.college_id, ARRAY['teacher'])
    AND c.teacher_id = public.my_teacher_id(e.college_id)
  )
);

CREATE OR REPLACE VIEW public.platform_college_counts AS
SELECT
  c.id AS college_id,
  c.name,
  c.slug,
  c.status,
  (SELECT count(*) FROM public.teachers t WHERE t.college_id = c.id AND t.active = true) AS active_teachers_count,
  (SELECT count(*) FROM public.students s WHERE s.college_id = c.id) AS students_count,
  (SELECT count(*) FROM public.classes cl WHERE cl.college_id = c.id) AS classes_count
FROM public.colleges c
WHERE public.is_super_admin();

-- ----------------------------------------------------------------------------
-- 5. Storage Bucket & Policies (`college-assets`)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('college-assets', 'college-assets', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY college_assets_member_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'college-assets'
    AND public.is_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY college_assets_owner_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'college-assets'
    AND public.is_owner(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY college_assets_owner_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'college-assets'
    AND public.is_owner(((storage.foldername(name))[1])::uuid)
  )
  WITH CHECK (
    bucket_id = 'college-assets'
    AND public.is_owner(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY college_assets_owner_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'college-assets'
    AND public.is_owner(((storage.foldername(name))[1])::uuid)
  );
