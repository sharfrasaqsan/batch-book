-- Fix platform_college_counts view so service_role (used by /api/platform/colleges)
-- can read aggregate teacher/student counts without bypassing is_super_admin() for user JWTs.
CREATE OR REPLACE VIEW public.platform_college_counts
WITH (security_invoker = true) AS
SELECT
  c.id AS college_id,
  c.name,
  c.slug,
  c.status,
  (SELECT count(*) FROM public.teachers t WHERE t.college_id = c.id AND t.active = true) AS active_teachers_count,
  (SELECT count(*) FROM public.students s WHERE s.college_id = c.id) AS students_count,
  (SELECT count(*) FROM public.classes cl WHERE cl.college_id = c.id) AS classes_count
FROM public.colleges c
WHERE public.is_super_admin() OR auth.role() = 'service_role';
