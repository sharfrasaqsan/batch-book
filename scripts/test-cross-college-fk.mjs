/**
 * Cross-college composite FK & DB constraint verification script (Step C).
 * Requires local Supabase Postgres running (`npx supabase start` + `npx supabase db reset`).
 * Usage:
 *   DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/postgres" node scripts/test-cross-college-fk.mjs
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const DB_URL =
  process.env.DATABASE_URL || "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

const sql = `
BEGIN;

-- 1. Create two colleges and seed Grades 1..13 via create_college_defaults()
INSERT INTO public.colleges (id, name, slug) VALUES
  ('11111111-1111-1111-1111-111111111111', 'College A', 'college-a'),
  ('22222222-2222-2222-2222-222222222222', 'College B', 'college-b');

SELECT public.create_college_defaults('11111111-1111-1111-1111-111111111111');
SELECT public.create_college_defaults('22222222-2222-2222-2222-222222222222');

DO $$
DECLARE
  cnt integer;
BEGIN
  SELECT count(*) INTO cnt FROM public.grades WHERE college_id = '11111111-1111-1111-1111-111111111111';
  IF cnt <> 13 THEN
    RAISE EXCEPTION 'Expected 13 default grades, got %', cnt;
  END IF;
END $$;

-- 2. Create valid parents in College A and College B
INSERT INTO public.academic_years (id, college_id, label, is_active) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '2027', true),
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', '2027', true);

INSERT INTO public.subjects (id, college_id, name) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Maths'),
  ('bbbbbbbb-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'Maths');

INSERT INTO public.teachers (id, college_id, full_name, email) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'Teacher A', 'ta@a.lk'),
  ('bbbbbbbb-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', 'Teacher B', 'tb@b.lk');

INSERT INTO public.students (id, college_id, full_name, guardian_name, guardian_phone) VALUES
  ('aaaaaaaa-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'Student A', 'Parent A', '0770000001'),
  ('bbbbbbbb-0000-0000-0000-000000000004', '22222222-2222-2222-2222-222222222222', 'Student B', 'Parent B', '0770000002');

-- 3. Proof: inserting a class in College A pointing at College B's teacher MUST FAIL (23503)
DO $$
DECLARE
  grade_a uuid;
BEGIN
  SELECT id INTO grade_a FROM public.grades WHERE college_id = '11111111-1111-1111-1111-111111111111' AND number = 6;
  BEGIN
    INSERT INTO public.classes (college_id, year_id, grade_id, subject_id, teacher_id, name)
    VALUES (
      '11111111-1111-1111-1111-111111111111',
      'aaaaaaaa-0000-0000-0000-000000000001',
      grade_a,
      'aaaaaaaa-0000-0000-0000-000000000002',
      'bbbbbbbb-0000-0000-0000-000000000003', -- Teacher from College B!
      'Cross-College Class'
    );
    RAISE EXCEPTION 'ERROR: Cross-college FK insert unexpectedly succeeded!';
  EXCEPTION WHEN foreign_key_violation THEN
    RAISE NOTICE 'PASS: Cross-college class->teacher FK rejected as expected.';
  END;
END $$;

-- 4. Proof: updating students.joined_at MUST FAIL
DO $$
BEGIN
  BEGIN
    UPDATE public.students SET joined_at = now() - interval '10 days'
    WHERE id = 'aaaaaaaa-0000-0000-0000-000000000004';
    RAISE EXCEPTION 'ERROR: joined_at update unexpectedly succeeded!';
  EXCEPTION WHEN raise_exception THEN
    RAISE NOTICE 'PASS: Immutable joined_at trigger rejected update.';
  END;
END $$;

ROLLBACK;
`;

try {
  const out = execFileSync("psql", [DB_URL, "-v", "ON_ERROR_STOP=1", "-c", sql], {
    encoding: "utf8",
  });
  console.log(out);
  assert.match(out, /PASS: Cross-college class->teacher FK rejected/);
  assert.match(out, /PASS: Immutable joined_at trigger rejected update/);
} catch (err) {
  console.error("Failed to run proof script against local Supabase Postgres:", err?.message || err);
  process.exit(1);
}
