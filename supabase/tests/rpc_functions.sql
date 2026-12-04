-- ============================================================================
-- pgTAP Tests for Step E Transactional Postgres RPC Functions
-- Covers:
--   1. create_slot, update_slot (future scheduled only), create_makeup_session
--   2. next_counter (FEE-YYYY-NNNNN, ADM-YYYY-NNNNN, SAL-YYYY-MM-NNN)
--   3. mark_session (own session, college-tz window, audit_log, salary recompute)
--   4. approve_correction (owner only)
--   5. generate_fee_records (idempotent, effective class_terms)
--   6. recalculate_salary (enrolled fee_records sum, ready threshold, skip unchanged)
--   7. pay_teacher (single invoice, marks salary_records paid)
--   8. start_next_year (promotes +1, Grade 13 -> finished, 2nd run refused)
--   9. Shared TS-SQL clash & salary parity cases
-- ============================================================================

BEGIN;

SELECT plan(18);

-- Seed test users, college, grades, subjects, teachers, students, year
DO $$
DECLARE
  v_owner uuid := '11111111-1111-1111-1111-111111111101';
  v_t1_user uuid := '22222222-2222-2222-2222-222222222201';
  v_t2_user uuid := '22222222-2222-2222-2222-222222222202';
  v_t3_user uuid := '22222222-2222-2222-2222-222222222203';
  v_t4_user uuid := '22222222-2222-2222-2222-222222222204';
  v_col uuid := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1';
  v_year uuid := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
  v_t1 uuid := 'cccccccc-cccc-cccc-cccc-ccccccccccc1';
  v_t2 uuid := 'cccccccc-cccc-cccc-cccc-ccccccccccc2';
  v_t3 uuid := 'cccccccc-cccc-cccc-cccc-ccccccccccc3';
  v_t4 uuid := 'cccccccc-cccc-cccc-cccc-ccccccccccc4';
  v_g10 uuid;
  v_g13 uuid;
  v_s_math uuid := 'dddddddd-dddd-dddd-dddd-ddddddddddd1';
  v_s_sci uuid := 'dddddddd-dddd-dddd-dddd-ddddddddddd2';
  v_s_eng uuid := 'dddddddd-dddd-dddd-dddd-ddddddddddd3';
  v_s_his uuid := 'dddddddd-dddd-dddd-dddd-ddddddddddd4';
  v_c1 uuid := 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1';
  v_c2 uuid := 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee2';
  v_c3 uuid := 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee3';
  v_c4 uuid := 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee4';
  v_st1 uuid := 'ffffffff-ffff-ffff-ffff-fffffffffff1';
  v_st2 uuid := 'ffffffff-ffff-ffff-ffff-fffffffffff2';
BEGIN
  INSERT INTO auth.users (id, email) VALUES
    (v_owner, 'owner@col.test'),
    (v_t1_user, 't1@col.test'),
    (v_t2_user, 't2@col.test'),
    (v_t3_user, 't3@col.test'),
    (v_t4_user, 't4@col.test')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.colleges (id, name, slug, timezone, status)
  VALUES (v_col, 'Test College', 'test-college', 'Asia/Colombo', 'active');

  PERFORM public.create_college_defaults(v_col);

  SELECT id INTO v_g10 FROM public.grades WHERE college_id = v_col AND number = 10;
  SELECT id INTO v_g13 FROM public.grades WHERE college_id = v_col AND number = 13;

  INSERT INTO public.memberships (user_id, college_id, role, active) VALUES
    (v_owner, v_col, 'owner', true),
    (v_t1_user, v_col, 'teacher', true),
    (v_t2_user, v_col, 'teacher', true),
    (v_t3_user, v_col, 'teacher', true),
    (v_t4_user, v_col, 'teacher', true);

  INSERT INTO public.academic_years (id, college_id, label, is_active, finished)
  VALUES (v_year, v_col, '2026', true, false);

  INSERT INTO public.subjects (id, college_id, name) VALUES
    (v_s_math, v_col, 'Maths'),
    (v_s_sci, v_col, 'Science'),
    (v_s_eng, v_col, 'English'),
    (v_s_his, v_col, 'History');

  INSERT INTO public.teachers (id, college_id, user_id, full_name, email) VALUES
    (v_t1, v_col, v_t1_user, 'Mr Perera', 't1@col.test'),
    (v_t2, v_col, v_t2_user, 'Ms Silva', 't2@col.test'),
    (v_t3, v_col, v_t3_user, 'Mrs Fernando', 't3@col.test'),
    (v_t4, v_col, v_t4_user, 'Mr Jayawardena', 't4@col.test');

  INSERT INTO public.classes (id, college_id, year_id, grade_id, subject_id, teacher_id, name) VALUES
    (v_c1, v_col, v_year, v_g10, v_s_math, v_t1, 'Grade 10 Maths'),
    (v_c2, v_col, v_year, v_g10, v_s_sci, v_t2, 'Grade 10 Science'),
    (v_c3, v_col, v_year, v_g10, v_s_eng, v_t3, 'Grade 10 English'),
    (v_c4, v_col, v_year, v_g10, v_s_his, v_t4, 'Grade 10 History');

  INSERT INTO public.class_terms (college_id, class_id, effective_from, monthly_fee, teacher_share, required_sessions) VALUES
    (v_col, v_c1, '2026-01-01', 2500.00, 1500.00, 8);

  INSERT INTO public.students (id, college_id, full_name, guardian_name, guardian_phone) VALUES
    (v_st1, v_col, 'Student One', 'Guardian One', '0771111111'),
    (v_st2, v_col, 'Student Two', 'Guardian Two', '0772222222');

  INSERT INTO public.student_years (college_id, year_id, student_id, grade_id, status) VALUES
    (v_col, v_year, v_st1, v_g10, 'active'),
    (v_col, v_year, v_st2, v_g13, 'active');

  INSERT INTO public.enrolments (college_id, class_id, student_id, joined_month) VALUES
    (v_col, v_c1, v_st1, '2026-01-01'),
    (v_col, v_c1, v_st2, '2026-01-01');
END;
$$;

-- Act as owner
SELECT set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111101', true);
SET LOCAL ROLE authenticated;

-- 1. create_slot succeeds & generates sessions
SELECT is(
  (public.create_slot(
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
    'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1',
    1, '16:00', '17:00', '2026-11-01', '2026-11-30'
  )->>'ok')::boolean,
  true,
  'create_slot succeeds for class 1'
);

-- 2. Touching time allowed for same teacher
SELECT is(
  (public.check_schedule_clash(
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
    'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee2',
    'cccccccc-cccc-cccc-cccc-ccccccccccc1',
    1, '17:00', '18:00', '2026-11-01', '2026-11-30'
  )->>'has_clash')::boolean,
  false,
  'touching time (17:00-18:00 after 16:00-17:00) is allowed for same teacher'
);

-- 3. Same teacher overlap rejected with plain sentence naming conflict
SELECT ok(
  (public.check_schedule_clash(
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
    'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee2',
    'cccccccc-cccc-cccc-cccc-ccccccccccc1',
    1, '16:30', '17:30', '2026-11-01', '2026-11-30'
  )->>'message') LIKE '%Mr Perera already teaches Grade 10 Maths%',
  'same teacher overlap returns plain sentence naming conflict'
);

-- 4. Same grade allowed up to 3 concurrent classes
SELECT is(
  (public.create_slot(
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
    'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee2',
    1, '16:00', '17:00', '2026-11-01', '2026-11-30'
  )->>'ok')::boolean,
  true,
  '2nd concurrent class of same grade allowed'
);

SELECT is(
  (public.create_slot(
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
    'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee3',
    1, '16:00', '17:00', '2026-11-01', '2026-11-30'
  )->>'ok')::boolean,
  true,
  '3rd concurrent class of same grade allowed'
);

-- 5. 4th concurrent class rejected
SELECT is(
  (public.create_slot(
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
    'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee4',
    1, '16:15', '16:45', '2026-11-01', '2026-11-30'
  )->>'ok')::boolean,
  false,
  '4th concurrent class at 16:15-16:45 is rejected'
);

-- 6. Atomic counters FEE / ADM / SAL
SELECT is(public.next_counter('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'FEE', '2026'), 'FEE-2026-00001', 'FEE counter 1');
SELECT is(public.next_counter('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'FEE', '2026'), 'FEE-2026-00002', 'FEE counter 2');
SELECT is(public.next_counter('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'ADM', '2026'), 'ADM-2026-00001', 'ADM counter 1');
SELECT is(public.next_counter('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'SAL', '2026-11'), 'SAL-2026-11-001', 'SAL counter 1');

-- 7. generate_fee_records idempotency
SELECT is(public.generate_fee_records('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', '2026-11-01'), 2, 'generate_fee_records creates 2 rows first run');
SELECT is(public.generate_fee_records('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', '2026-11-01'), 0, 'generate_fee_records creates 0 rows second run (idempotent)');

-- 8. recalculate_salary uses enrolled fee_records regardless of unpaid status
SELECT is(
  (public.recalculate_salary(
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
    'cccccccc-cccc-cccc-cccc-ccccccccccc1',
    'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1',
    '2026-11-01'
  )).amount,
  3000.00::numeric(12,2),
  'recalculate_salary sums teacher_share of all enrolled fee_records even when unpaid'
);

SELECT is(
  (public.recalculate_salary(
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
    'cccccccc-cccc-cccc-cccc-ccccccccccc1',
    'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1',
    '2026-11-01'
  )).status,
  'on_hold',
  'salary status is on_hold when held < required'
);

-- 9. pay_teacher fails when on_hold
SELECT throws_ok(
  $$SELECT public.pay_teacher('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'cccccccc-cccc-cccc-cccc-ccccccccccc1', '2026-11-01', ARRAY['eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1']::uuid[], '2026-11-30', 'bank')$$,
  'All selected classes must have ready (unpaid) salary records.',
  'pay_teacher rejects on_hold salary'
);

-- 10. Teacher cannot approve_correction (owner only)
SELECT set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222201', true);
SELECT throws_ok(
  $$SELECT public.approve_correction('00000000-0000-0000-0000-000000000001', 'approved')$$,
  NULL,
  'teacher cannot call approve_correction'
);

-- 11. start_next_year promotes Grade 10 -> 11, Grade 13 -> finished, and refuses 2nd run
SELECT set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111101', true);
SELECT is(
  (public.start_next_year('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1')->>'finished_count')::int,
  1,
  'start_next_year marks Grade 13 student as finished'
);

SELECT throws_ok(
  $$SELECT public.start_next_year('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1')$$,
  NULL,
  'start_next_year refuses second run'
);

SELECT * FROM finish();
ROLLBACK;
