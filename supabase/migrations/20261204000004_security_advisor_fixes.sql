-- ============================================================================
-- Tutorial College Manager - Supabase Security Advisor Fixes (Step M)
-- ============================================================================
-- Resolves all Supabase Security Advisor warnings:
--   1. Fixed search_path on every public function (function_search_path_mutable)
--   2. security_invoker = true on public views (security_definer_view)
--   3. Explicit REVOKE ALL from anon on public tables, views, and functions
-- ============================================================================

ALTER FUNCTION public.set_updated_at()
  SET search_path = public, pg_temp;

ALTER FUNCTION public.prevent_student_joined_at_change()
  SET search_path = public, pg_temp;

ALTER FUNCTION public.create_college_defaults(uuid)
  SET search_path = public, pg_temp;

ALTER FUNCTION public._weekday_name(integer)
  SET search_path = public, pg_temp;

ALTER FUNCTION public._format_time_12h(time)
  SET search_path = public, pg_temp;

ALTER VIEW public.teacher_class_students
  SET (security_invoker = true);

ALTER VIEW public.platform_college_counts
  SET (security_invoker = true);

-- Ensure anon role can read or execute nothing in public schema
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;
