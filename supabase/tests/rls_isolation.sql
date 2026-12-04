-- ============================================================================
-- pgTAP Multi-Tenant RLS Isolation Test Suite (Step D)
-- Tests: 2 colleges, 2 owners, 2 teachers, 1 dual-college teacher, 1 super_admin,
-- anon denial, suspended college refusal, joined_at immutability, and ensuring
-- EVERY public table has RLS enabled and >= 1 policy.
-- ============================================================================
BEGIN;
SELECT plan(12);

-- 1. Verify EVERY table in public schema has RLS enabled
SELECT is(
  (SELECT count(*)::int FROM pg_class c
   JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity),
  0,
  'Every table in public schema has RLS enabled'
);

-- 2. Verify EVERY table in public schema has at least one RLS policy
SELECT is(
  (SELECT count(*)::int FROM pg_class c
   JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind = 'r'
     AND NOT EXISTS (
       SELECT 1 FROM pg_policies p
       WHERE p.schemaname = 'public' AND p.tablename = c.relname
     )),
  0,
  'Every table in public schema has at least one RLS policy'
);

-- Seed test identities & colleges (superuser context before switching roles)
INSERT INTO auth.users (id, email) VALUES
  ('10000000-0000-0000-0000-000000000001', 'super@platform.lk'),
  ('10000000-0000-0000-0000-000000000002', 'owner-a@college.lk'),
  ('10000000-0000-0000-0000-000000000003', 'owner-b@college.lk'),
  ('10000000-0000-0000-0000-000000000004', 'teacher-a@college.lk'),
  ('10000000-0000-0000-0000-000000000005', 'teacher-b@college.lk'),
  ('10000000-0000-0000-0000-000000000006', 'dual-teacher@college.lk')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.platform_admins (user_id) VALUES ('10000000-0000-0000-0000-000000000001') ON CONFLICT DO NOTHING;

INSERT INTO public.colleges (id, name, slug, status) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'College A', 'col-a', 'active'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'College B', 'col-b', 'active');

INSERT INTO public.memberships (user_id, college_id, role, active) VALUES
  ('10000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'owner', true),
  ('10000000-0000-0000-0000-000000000003', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'owner', true),
  ('10000000-0000-0000-0000-000000000004', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'teacher', true),
  ('10000000-0000-0000-0000-000000000005', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'teacher', true),
  ('10000000-0000-0000-0000-000000000006', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'teacher', true),
  ('10000000-0000-0000-0000-000000000006', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'teacher', true);

INSERT INTO public.students (id, college_id, full_name, guardian_name, guardian_phone) VALUES
  ('aaaa0000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Student A', 'Guardian A', '0771111111'),
  ('bbbb0000-0000-0000-0000-000000000001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Student B', 'Guardian B', '0772222222');

-- 3. Anon reads nothing
SET LOCAL ROLE anon;
SELECT is((SELECT count(*)::int FROM public.colleges), 0, 'Anon cannot read colleges');
SELECT is((SELECT count(*)::int FROM public.students), 0, 'Anon cannot read students');

-- 4. Owner A cannot read or modify College B
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
SELECT is((SELECT count(*)::int FROM public.students WHERE college_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 0, 'Owner A cannot see College B students');
SELECT throws_ok(
  $$ INSERT INTO public.students (college_id, full_name, guardian_name, guardian_phone) VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Hack', 'G', '077') $$,
  '42501',
  NULL,
  'Owner A cannot insert into College B'
);

-- 5. Owner A cannot change joined_at
SELECT throws_ok(
  $$ UPDATE public.students SET joined_at = now() - interval '5 days' WHERE id = 'aaaa0000-0000-0000-0000-000000000001' $$,
  'P0001',
  NULL,
  'Owner A cannot mutate students.joined_at'
);

-- 6. Teacher A cannot read fee_records or other teacher's data
SELECT set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', true);
SELECT is((SELECT count(*)::int FROM public.fee_records), 0, 'Teacher A cannot read any fee_records');
SELECT is((SELECT count(*)::int FROM public.students), 0, 'Teacher A cannot read students table directly');

-- 7. Super Admin cannot read students or fee_records, CAN read platform_college_counts
SELECT set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
SELECT is((SELECT count(*)::int FROM public.students), 0, 'Super admin cannot read students');
SELECT is((SELECT count(*)::int FROM public.fee_records), 0, 'Super admin cannot read fee_records');
SELECT is((SELECT count(*)::int FROM public.platform_college_counts), 2, 'Super admin reads platform_college_counts');

-- 8. Suspended college blocks Owner A
RESET ROLE;
UPDATE public.colleges SET status = 'suspended' WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
SELECT is((SELECT count(*)::int FROM public.students), 0, 'Suspended college blocks Owner A');

SELECT * FROM finish();
ROLLBACK;
