-- ============================================================================
-- Tutorial College Manager - Transactional Postgres RPC Functions (Step E)
-- ============================================================================
-- All functions:
--   - Use SECURITY DEFINER with fixed search_path = public, auth, pg_temp
--   - Verify caller role and active college membership via is_owner / is_member / my_teacher_id
--   - Enforce per-college advisory locks (pg_advisory_xact_lock) for scheduling
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Helper: Day name for plain-sentence clash messages (0=Sunday .. 6=Saturday)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._weekday_name(p_weekday integer)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_weekday
    WHEN 0 THEN 'Sunday'
    WHEN 1 THEN 'Monday'
    WHEN 2 THEN 'Tuesday'
    WHEN 3 THEN 'Wednesday'
    WHEN 4 THEN 'Thursday'
    WHEN 5 THEN 'Friday'
    WHEN 6 THEN 'Saturday'
    ELSE ''
  END;
$$;

-- ----------------------------------------------------------------------------
-- Helper: Format 24h time as "04:00 PM" matching lib/dates.ts formatTimeDisplay
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._format_time_12h(p_time time)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT to_char(p_time, 'HH12:MI AM');
$$;

-- ----------------------------------------------------------------------------
-- Helper: Shared Clash Checker for slots & sessions
-- Rules:
--   1. Same teacher cannot overlap.
--   2. Same class cannot overlap.
--   3. At most 3 classes may overlap at any instant (3 classrooms).
--   4. Same grade MAY overlap (if different teachers and <= 3 classrooms).
--   5. Touching times (endA = startB) are allowed.
-- Returns jsonb: { has_clash: boolean, message?: text }
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_schedule_clash(
  p_college_id uuid,
  p_class_id uuid,
  p_teacher_id uuid,
  p_weekday integer,
  p_start_time time,
  p_end_time time,
  p_valid_from date DEFAULT NULL,
  p_valid_to date DEFAULT NULL,
  p_session_date date DEFAULT NULL,
  p_exclude_slot_id uuid DEFAULT NULL,
  p_exclude_session_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_class_name text;
  v_teacher_name text;
  v_conflict record;
  v_day_label text;
  v_t time;
  v_active_count integer;
BEGIN
  IF p_start_time >= p_end_time THEN
    RETURN jsonb_build_object(
      'has_clash', true,
      'message', 'End time must be after start time.'
    );
  END IF;

  SELECT c.name INTO v_class_name
  FROM public.classes c
  WHERE c.college_id = p_college_id AND c.id = p_class_id;

  SELECT t.full_name INTO v_teacher_name
  FROM public.teachers t
  WHERE t.college_id = p_college_id AND t.id = p_teacher_id;

  v_day_label := COALESCE(
    CASE WHEN p_session_date IS NOT NULL THEN to_char(p_session_date, 'Dy DD Mon') END,
    public._weekday_name(p_weekday)
  );

  -- Build candidate's relevant existing intervals (slots for slot checks, sessions for date checks)
  -- Rule 1: Teacher conflict
  IF p_session_date IS NOT NULL THEN
    SELECT
      s.class_id,
      c.name AS class_name,
      s.start_time,
      s.end_time
    INTO v_conflict
    FROM public.sessions s
    JOIN public.classes c ON c.college_id = s.college_id AND c.id = s.class_id
    WHERE s.college_id = p_college_id
      AND s.session_date = p_session_date
      AND s.status IN ('scheduled', 'held')
      AND (p_exclude_session_id IS NULL OR s.id <> p_exclude_session_id)
      AND s.teacher_id = p_teacher_id
      AND s.start_time < p_end_time
      AND p_start_time < s.end_time
    LIMIT 1;
  ELSE
    SELECT
      sl.class_id,
      c.name AS class_name,
      sl.start_time,
      sl.end_time
    INTO v_conflict
    FROM public.slots sl
    JOIN public.classes c ON c.college_id = sl.college_id AND c.id = sl.class_id
    WHERE sl.college_id = p_college_id
      AND sl.weekday = p_weekday
      AND (p_exclude_slot_id IS NULL OR sl.id <> p_exclude_slot_id)
      AND (p_valid_from IS NULL OR sl.valid_to >= p_valid_from)
      AND (p_valid_to IS NULL OR sl.valid_from <= p_valid_to)
      AND c.teacher_id = p_teacher_id
      AND sl.start_time < p_end_time
      AND p_start_time < sl.end_time
    LIMIT 1;
  END IF;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'has_clash', true,
      'message', format(
        '%s already teaches %s on %s from %s to %s.',
        COALESCE(v_teacher_name, 'The teacher'),
        v_conflict.class_name,
        v_day_label,
        public._format_time_12h(v_conflict.start_time),
        public._format_time_12h(v_conflict.end_time)
      )
    );
  END IF;

  -- Rule 2: Same-class overlap conflict
  IF p_session_date IS NOT NULL THEN
    SELECT
      s.start_time,
      s.end_time
    INTO v_conflict
    FROM public.sessions s
    WHERE s.college_id = p_college_id
      AND s.session_date = p_session_date
      AND s.status IN ('scheduled', 'held')
      AND (p_exclude_session_id IS NULL OR s.id <> p_exclude_session_id)
      AND s.class_id = p_class_id
      AND s.start_time < p_end_time
      AND p_start_time < s.end_time
    LIMIT 1;
  ELSE
    SELECT
      sl.start_time,
      sl.end_time
    INTO v_conflict
    FROM public.slots sl
    WHERE sl.college_id = p_college_id
      AND sl.weekday = p_weekday
      AND (p_exclude_slot_id IS NULL OR sl.id <> p_exclude_slot_id)
      AND (p_valid_from IS NULL OR sl.valid_to >= p_valid_from)
      AND (p_valid_to IS NULL OR sl.valid_from <= p_valid_to)
      AND sl.class_id = p_class_id
      AND sl.start_time < p_end_time
      AND p_start_time < sl.end_time
    LIMIT 1;
  END IF;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'has_clash', true,
      'message', format(
        '%s already has a session on %s from %s to %s.',
        COALESCE(v_class_name, 'This class'),
        v_day_label,
        public._format_time_12h(v_conflict.start_time),
        public._format_time_12h(v_conflict.end_time)
      )
    );
  END IF;

  -- Rule 3: At most 3 concurrent classes at any instant
  IF p_session_date IS NOT NULL THEN
    FOR v_t IN
      SELECT DISTINCT pt FROM (
        SELECT p_start_time AS pt
        UNION ALL
        SELECT s.start_time AS pt
        FROM public.sessions s
        WHERE s.college_id = p_college_id
          AND s.session_date = p_session_date
          AND s.status IN ('scheduled', 'held')
          AND (p_exclude_session_id IS NULL OR s.id <> p_exclude_session_id)
          AND s.start_time < p_end_time
          AND p_start_time < s.end_time
          AND s.start_time > p_start_time
      ) pts
    LOOP
      SELECT 1 + count(*)::int INTO v_active_count
      FROM public.sessions s
      WHERE s.college_id = p_college_id
        AND s.session_date = p_session_date
        AND s.status IN ('scheduled', 'held')
        AND (p_exclude_session_id IS NULL OR s.id <> p_exclude_session_id)
        AND s.start_time <= v_t
        AND s.end_time > v_t;

      IF v_active_count > 3 THEN
        RETURN jsonb_build_object(
          'has_clash', true,
          'message', 'Three classes already run at that time. We currently have 3 classrooms.'
        );
      END IF;
    END LOOP;
  ELSE
    FOR v_t IN
      SELECT DISTINCT pt FROM (
        SELECT p_start_time AS pt
        UNION ALL
        SELECT sl.start_time AS pt
        FROM public.slots sl
        WHERE sl.college_id = p_college_id
          AND sl.weekday = p_weekday
          AND (p_exclude_slot_id IS NULL OR sl.id <> p_exclude_slot_id)
          AND (p_valid_from IS NULL OR sl.valid_to >= p_valid_from)
          AND (p_valid_to IS NULL OR sl.valid_from <= p_valid_to)
          AND sl.start_time < p_end_time
          AND p_start_time < sl.end_time
          AND sl.start_time > p_start_time
      ) pts
    LOOP
      SELECT 1 + count(*)::int INTO v_active_count
      FROM public.slots sl
      WHERE sl.college_id = p_college_id
        AND sl.weekday = p_weekday
        AND (p_exclude_slot_id IS NULL OR sl.id <> p_exclude_slot_id)
        AND (p_valid_from IS NULL OR sl.valid_to >= p_valid_from)
        AND (p_valid_to IS NULL OR sl.valid_from <= p_valid_to)
        AND sl.start_time <= v_t
        AND sl.end_time > v_t;

      IF v_active_count > 3 THEN
        RETURN jsonb_build_object(
          'has_clash', true,
          'message', 'Three classes already run at that time. We currently have 3 classrooms.'
        );
      END IF;
    END LOOP;
  END IF;

  RETURN jsonb_build_object('has_clash', false);
END;
$$;

-- ----------------------------------------------------------------------------
-- 1a. create_slot
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_slot(
  p_college_id uuid,
  p_class_id uuid,
  p_weekday integer,
  p_start_time time,
  p_end_time time,
  p_valid_from date,
  p_valid_to date
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_class record;
  v_clash jsonb;
  v_slot_id uuid;
  v_d date;
  v_sessions_created integer := 0;
BEGIN
  -- Per-college advisory lock
  PERFORM pg_advisory_xact_lock(hashtext('schedule:' || p_college_id::text));

  IF NOT public.is_member(p_college_id, ARRAY['owner', 'teacher']) THEN
    RAISE EXCEPTION 'Unauthorized: caller is not an active member of this college.';
  END IF;

  SELECT * INTO v_class
  FROM public.classes
  WHERE college_id = p_college_id AND id = p_class_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Class not found in this college.';
  END IF;

  IF NOT public.is_owner(p_college_id) AND public.my_teacher_id(p_college_id) IS DISTINCT FROM v_class.teacher_id THEN
    RAISE EXCEPTION 'Unauthorized: teachers can only create slots for their own classes.';
  END IF;

  IF p_valid_to < p_valid_from THEN
    RETURN jsonb_build_object('ok', false, 'clash', false, 'message', 'Valid to date must be on or after valid from date.');
  END IF;

  v_clash := public.check_schedule_clash(
    p_college_id,
    p_class_id,
    v_class.teacher_id,
    p_weekday,
    p_start_time,
    p_end_time,
    p_valid_from,
    p_valid_to,
    NULL,
    NULL,
    NULL
  );

  IF (v_clash->>'has_clash')::boolean THEN
    RETURN jsonb_build_object('ok', false, 'clash', true, 'message', v_clash->>'message');
  END IF;

  INSERT INTO public.slots (
    college_id, class_id, weekday, start_time, end_time, valid_from, valid_to, created_by
  ) VALUES (
    p_college_id, p_class_id, p_weekday::smallint, p_start_time, p_end_time, p_valid_from, p_valid_to, auth.uid()
  )
  RETURNING id INTO v_slot_id;

  FOR v_d IN
    SELECT gs::date
    FROM generate_series(p_valid_from, p_valid_to, interval '1 day') AS gs
    WHERE EXTRACT(DOW FROM gs)::int = p_weekday
  LOOP
    INSERT INTO public.sessions (
      college_id, class_id, teacher_id, slot_id, session_date, start_time, end_time,
      type, status, counts_for_month
    ) VALUES (
      p_college_id, p_class_id, v_class.teacher_id, v_slot_id, v_d, p_start_time, p_end_time,
      'regular', 'scheduled', date_trunc('month', v_d)::date
    );
    v_sessions_created := v_sessions_created + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'ok', true,
    'slot_id', v_slot_id,
    'sessions_created', v_sessions_created
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 1b. update_slot (regenerates ONLY future scheduled sessions)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_slot(
  p_college_id uuid,
  p_slot_id uuid,
  p_weekday integer,
  p_start_time time,
  p_end_time time,
  p_valid_from date,
  p_valid_to date
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_slot record;
  v_class record;
  v_tz text;
  v_today date;
  v_clash jsonb;
  v_d date;
  v_gen_start date;
  v_sessions_created integer := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('schedule:' || p_college_id::text));

  IF NOT public.is_member(p_college_id, ARRAY['owner', 'teacher']) THEN
    RAISE EXCEPTION 'Unauthorized: caller is not an active member of this college.';
  END IF;

  SELECT * INTO v_slot
  FROM public.slots
  WHERE college_id = p_college_id AND id = p_slot_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Slot not found in this college.';
  END IF;

  SELECT * INTO v_class
  FROM public.classes
  WHERE college_id = p_college_id AND id = v_slot.class_id;

  IF NOT public.is_owner(p_college_id) AND public.my_teacher_id(p_college_id) IS DISTINCT FROM v_class.teacher_id THEN
    RAISE EXCEPTION 'Unauthorized: teachers can only edit slots for their own classes.';
  END IF;

  IF p_valid_to < p_valid_from THEN
    RETURN jsonb_build_object('ok', false, 'clash', false, 'message', 'Valid to date must be on or after valid from date.');
  END IF;

  v_clash := public.check_schedule_clash(
    p_college_id,
    v_class.id,
    v_class.teacher_id,
    p_weekday,
    p_start_time,
    p_end_time,
    p_valid_from,
    p_valid_to,
    NULL,
    p_slot_id,
    NULL
  );

  IF (v_clash->>'has_clash')::boolean THEN
    RETURN jsonb_build_object('ok', false, 'clash', true, 'message', v_clash->>'message');
  END IF;

  SELECT timezone INTO v_tz FROM public.colleges WHERE id = p_college_id;
  v_today := (now() AT TIME ZONE COALESCE(v_tz, 'Asia/Colombo'))::date;

  UPDATE public.slots
  SET weekday = p_weekday::smallint,
      start_time = p_start_time,
      end_time = p_end_time,
      valid_from = p_valid_from,
      valid_to = p_valid_to,
      updated_at = now()
  WHERE college_id = p_college_id AND id = p_slot_id;

  -- Delete ONLY future scheduled sessions for this slot
  DELETE FROM public.sessions
  WHERE college_id = p_college_id
    AND slot_id = p_slot_id
    AND status = 'scheduled'
    AND session_date >= v_today;

  v_gen_start := GREATEST(p_valid_from, v_today);

  IF v_gen_start <= p_valid_to THEN
    FOR v_d IN
      SELECT gs::date
      FROM generate_series(v_gen_start, p_valid_to, interval '1 day') AS gs
      WHERE EXTRACT(DOW FROM gs)::int = p_weekday
    LOOP
      -- Skip if a non-deleted (e.g., already held/missed) session exists on that date for this slot
      IF NOT EXISTS (
        SELECT 1 FROM public.sessions s
        WHERE s.college_id = p_college_id
          AND s.slot_id = p_slot_id
          AND s.session_date = v_d
      ) THEN
        INSERT INTO public.sessions (
          college_id, class_id, teacher_id, slot_id, session_date, start_time, end_time,
          type, status, counts_for_month
        ) VALUES (
          p_college_id, v_class.id, v_class.teacher_id, p_slot_id, v_d, p_start_time, p_end_time,
          'regular', 'scheduled', date_trunc('month', v_d)::date
        );
        v_sessions_created := v_sessions_created + 1;
      END IF;
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'slot_id', p_slot_id,
    'sessions_created', v_sessions_created
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 1c. create_makeup_session
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_makeup_session(
  p_college_id uuid,
  p_class_id uuid,
  p_session_date date,
  p_start_time time,
  p_end_time time,
  p_counts_for_month date DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_class record;
  v_clash jsonb;
  v_session_id uuid;
  v_counts_month date;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('schedule:' || p_college_id::text));

  IF NOT public.is_member(p_college_id, ARRAY['owner', 'teacher']) THEN
    RAISE EXCEPTION 'Unauthorized: caller is not an active member of this college.';
  END IF;

  SELECT * INTO v_class
  FROM public.classes
  WHERE college_id = p_college_id AND id = p_class_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Class not found in this college.';
  END IF;

  IF NOT public.is_owner(p_college_id) AND public.my_teacher_id(p_college_id) IS DISTINCT FROM v_class.teacher_id THEN
    RAISE EXCEPTION 'Unauthorized: teachers can only schedule make-up sessions for their own classes.';
  END IF;

  v_clash := public.check_schedule_clash(
    p_college_id,
    p_class_id,
    v_class.teacher_id,
    EXTRACT(DOW FROM p_session_date)::int,
    p_start_time,
    p_end_time,
    NULL,
    NULL,
    p_session_date,
    NULL,
    NULL
  );

  IF (v_clash->>'has_clash')::boolean THEN
    RETURN jsonb_build_object('ok', false, 'clash', true, 'message', v_clash->>'message');
  END IF;

  v_counts_month := date_trunc('month', COALESCE(p_counts_for_month, p_session_date))::date;

  INSERT INTO public.sessions (
    college_id, class_id, teacher_id, slot_id, session_date, start_time, end_time,
    type, status, counts_for_month
  ) VALUES (
    p_college_id, p_class_id, v_class.teacher_id, NULL, p_session_date, p_start_time, p_end_time,
    'makeup', 'scheduled', v_counts_month
  )
  RETURNING id INTO v_session_id;

  RETURN jsonb_build_object(
    'ok', true,
    'session_id', v_session_id
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. next_counter(college_id, kind, scope)
-- Atomic numbers: FEE-YYYY-NNNNN, ADM-YYYY-NNNNN, SAL-YYYY-MM-NNN
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.next_counter(
  p_college_id uuid,
  p_kind text,
  p_scope text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_seq bigint;
BEGIN
  IF NOT public.is_owner(p_college_id) THEN
    RAISE EXCEPTION 'Unauthorized: only college owners can generate sequence numbers.';
  END IF;

  IF p_kind NOT IN ('FEE', 'ADM', 'SAL') THEN
    RAISE EXCEPTION 'Invalid counter kind: %. Expected FEE, ADM, or SAL.', p_kind;
  END IF;

  INSERT INTO public.counters (college_id, kind, scope, value)
  VALUES (p_college_id, p_kind, p_scope, 1)
  ON CONFLICT (college_id, kind, scope)
  DO UPDATE SET value = public.counters.value + 1, updated_at = now()
  RETURNING value INTO v_seq;

  IF p_kind = 'SAL' THEN
    RETURN format('SAL-%s-%s', left(p_scope, 7), lpad(v_seq::text, 3, '0'));
  END IF;

  RETURN format('%s-%s-%s', p_kind, left(p_scope, 4), lpad(v_seq::text, 5, '0'));
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. generate_fee_records(college_id, year_id, month)
-- Idempotent generation from enrolments & class_terms effective that month
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.generate_fee_records(
  p_college_id uuid,
  p_year_id uuid,
  p_month date
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_month date := date_trunc('month', p_month)::date;
  v_inserted integer := 0;
BEGIN
  IF NOT public.is_owner(p_college_id) THEN
    RAISE EXCEPTION 'Unauthorized: only college owners can generate fee records.';
  END IF;

  INSERT INTO public.fee_records (
    college_id, student_id, class_id, month, amount, teacher_share, status
  )
  SELECT
    p_college_id,
    e.student_id,
    c.id,
    v_month,
    eff.monthly_fee,
    eff.teacher_share,
    'unpaid'
  FROM public.classes c
  JOIN public.enrolments e
    ON e.college_id = c.college_id
   AND e.class_id = c.id
   AND e.joined_month <= v_month
  CROSS JOIN LATERAL (
    SELECT ct.monthly_fee, ct.teacher_share
    FROM public.class_terms ct
    WHERE ct.college_id = c.college_id
      AND ct.class_id = c.id
      AND ct.effective_from <= v_month
    ORDER BY ct.effective_from DESC
    LIMIT 1
  ) eff
  WHERE c.college_id = p_college_id
    AND c.year_id = p_year_id
  ON CONFLICT (college_id, student_id, class_id, month) DO NOTHING;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN v_inserted;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. recalculate_salary(college_id, teacher_id, class_id, month)
-- Amount = SUM(teacher_share) of that month fee_records (enrolled, not paid)
-- Ready when held >= required; no proportional reduction; skip write if unchanged
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.recalculate_salary(
  p_college_id uuid,
  p_teacher_id uuid,
  p_class_id uuid,
  p_month date
)
RETURNS public.salary_records
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_month date := date_trunc('month', p_month)::date;
  v_required integer := 8;
  v_held integer := 0;
  v_student_count integer := 0;
  v_amount numeric(12,2) := 0;
  v_status text;
  v_existing public.salary_records;
  v_result public.salary_records;
BEGIN
  IF NOT public.is_member(p_college_id, ARRAY['owner', 'teacher']) THEN
    RAISE EXCEPTION 'Unauthorized: caller is not an active member of this college.';
  END IF;

  SELECT COALESCE(
    (SELECT ct.required_sessions
     FROM public.class_terms ct
     WHERE ct.college_id = p_college_id
       AND ct.class_id = p_class_id
       AND ct.effective_from <= v_month
     ORDER BY ct.effective_from DESC
     LIMIT 1),
    8
  ) INTO v_required;

  SELECT count(*)::int INTO v_held
  FROM public.sessions s
  WHERE s.college_id = p_college_id
    AND s.class_id = p_class_id
    AND s.counts_for_month = v_month
    AND s.status = 'held';

  SELECT count(*)::int, COALESCE(SUM(fr.teacher_share), 0)::numeric(12,2)
  INTO v_student_count, v_amount
  FROM public.fee_records fr
  WHERE fr.college_id = p_college_id
    AND fr.class_id = p_class_id
    AND fr.month = v_month;

  SELECT * INTO v_existing
  FROM public.salary_records sr
  WHERE sr.college_id = p_college_id
    AND sr.teacher_id = p_teacher_id
    AND sr.class_id = p_class_id
    AND sr.month = v_month;

  IF FOUND AND v_existing.status = 'paid' THEN
    v_status := 'paid';
  ELSIF v_held >= v_required THEN
    v_status := 'ready';
  ELSE
    v_status := 'on_hold';
  END IF;

  -- Skip write when nothing changed
  IF FOUND
     AND v_existing.student_count = v_student_count
     AND v_existing.amount = v_amount
     AND v_existing.required = v_required
     AND v_existing.held = v_held
     AND v_existing.status = v_status
  THEN
    RETURN v_existing;
  END IF;

  INSERT INTO public.salary_records (
    college_id, teacher_id, class_id, month, student_count, amount, required, held, status
  ) VALUES (
    p_college_id, p_teacher_id, p_class_id, v_month, v_student_count, v_amount, v_required, v_held, v_status
  )
  ON CONFLICT (college_id, teacher_id, class_id, month)
  DO UPDATE SET
    student_count = EXCLUDED.student_count,
    amount = EXCLUDED.amount,
    required = EXCLUDED.required,
    held = EXCLUDED.held,
    status = CASE WHEN public.salary_records.status = 'paid' THEN 'paid' ELSE EXCLUDED.status END,
    updated_at = now()
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. mark_session(session_id, status)
-- Own sessions only, inside marking window (college tz), writes audit_log, triggers salary recompute
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mark_session(
  p_session_id uuid,
  p_status text
)
RETURNS public.sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_session public.sessions;
  v_updated public.sessions;
  v_tz text;
  v_now_local timestamp;
  v_window_start timestamp;
  v_window_end timestamp;
BEGIN
  IF p_status NOT IN ('held', 'missed') THEN
    RAISE EXCEPTION 'Invalid session status: %. Must be held or missed.', p_status;
  END IF;

  SELECT * INTO v_session
  FROM public.sessions
  WHERE id = p_session_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Session not found.';
  END IF;

  IF NOT public.is_member(v_session.college_id, ARRAY['owner', 'teacher']) THEN
    RAISE EXCEPTION 'Unauthorized: caller is not an active member of this college.';
  END IF;

  -- Teachers can mark only their own sessions
  IF public.my_teacher_id(v_session.college_id) IS DISTINCT FROM v_session.teacher_id THEN
    RAISE EXCEPTION 'Unauthorized: teachers can only mark their own sessions.';
  END IF;

  SELECT timezone INTO v_tz FROM public.colleges WHERE id = v_session.college_id;
  v_now_local := now() AT TIME ZONE COALESCE(v_tz, 'Asia/Colombo');
  v_window_start := v_session.session_date + v_session.start_time;
  v_window_end := (v_session.session_date + 3) + time '23:59:59.999999';

  IF v_now_local < v_window_start OR v_now_local > v_window_end THEN
    RAISE EXCEPTION 'Marking window is closed. Sessions can be marked from start time until the end of the 3rd day after the session date.';
  END IF;

  UPDATE public.sessions
  SET status = p_status,
      marked_at = now(),
      marked_by = auth.uid(),
      updated_at = now()
  WHERE id = v_session.id AND college_id = v_session.college_id
  RETURNING * INTO v_updated;

  INSERT INTO public.audit_log (college_id, who, action, before, after)
  VALUES (
    v_session.college_id,
    COALESCE(auth.uid()::text, 'system'),
    'mark_session',
    to_jsonb(v_session),
    to_jsonb(v_updated)
  );

  PERFORM public.recalculate_salary(
    v_updated.college_id,
    v_updated.teacher_id,
    v_updated.class_id,
    v_updated.counts_for_month
  );

  RETURN v_updated;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. approve_correction(request_id, decision) — owner only
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.approve_correction(
  p_request_id uuid,
  p_decision text
)
RETURNS public.correction_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_req public.correction_requests;
  v_updated_req public.correction_requests;
  v_session public.sessions;
BEGIN
  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Invalid decision: %. Must be approved or rejected.', p_decision;
  END IF;

  SELECT * INTO v_req
  FROM public.correction_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Correction request not found.';
  END IF;

  IF NOT public.is_owner(v_req.college_id) THEN
    RAISE EXCEPTION 'Unauthorized: only college owners can resolve correction requests.';
  END IF;

  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'Correction request has already been resolved.';
  END IF;

  UPDATE public.correction_requests
  SET status = p_decision,
      resolved_by = auth.uid(),
      resolved_at = now(),
      updated_at = now()
  WHERE id = v_req.id AND college_id = v_req.college_id
  RETURNING * INTO v_updated_req;

  IF p_decision = 'approved' THEN
    UPDATE public.sessions
    SET status = v_req.requested_status,
        marked_at = now(),
        marked_by = auth.uid(),
        updated_at = now()
    WHERE id = v_req.session_id AND college_id = v_req.college_id
    RETURNING * INTO v_session;

    IF FOUND THEN
      PERFORM public.recalculate_salary(
        v_session.college_id,
        v_session.teacher_id,
        v_session.class_id,
        v_session.counts_for_month
      );
    END IF;
  END IF;

  INSERT INTO public.audit_log (college_id, who, action, before, after)
  VALUES (
    v_req.college_id,
    COALESCE(auth.uid()::text, 'system'),
    'approve_correction',
    to_jsonb(v_req),
    to_jsonb(v_updated_req)
  );

  RETURN v_updated_req;
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. pay_teacher(college_id, teacher_id, month, class_ids, deposit_date, method)
-- One invoice + invoice_lines + marks salary_records paid, all in one transaction
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pay_teacher(
  p_college_id uuid,
  p_teacher_id uuid,
  p_month date,
  p_class_ids uuid[],
  p_deposit_date date,
  p_method text
)
RETURNS public.invoices
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_month date := date_trunc('month', p_month)::date;
  v_ready_count integer;
  v_total numeric(12,2);
  v_invoice_no text;
  v_invoice public.invoices;
BEGIN
  IF NOT public.is_owner(p_college_id) THEN
    RAISE EXCEPTION 'Unauthorized: only college owners can pay teacher salaries.';
  END IF;

  IF p_method NOT IN ('bank', 'cash', 'cheque') THEN
    RAISE EXCEPTION 'Invalid payment method: %.', p_method;
  END IF;

  IF p_class_ids IS NULL OR COALESCE(array_length(p_class_ids, 1), 0) = 0 THEN
    RAISE EXCEPTION 'At least one class must be selected.';
  END IF;

  -- Lock target salary records
  PERFORM 1
  FROM public.salary_records sr
  WHERE sr.college_id = p_college_id
    AND sr.teacher_id = p_teacher_id
    AND sr.month = v_month
    AND sr.class_id = ANY(p_class_ids)
  FOR UPDATE;

  SELECT count(*)::int, COALESCE(SUM(sr.amount), 0)::numeric(12,2)
  INTO v_ready_count, v_total
  FROM public.salary_records sr
  WHERE sr.college_id = p_college_id
    AND sr.teacher_id = p_teacher_id
    AND sr.month = v_month
    AND sr.class_id = ANY(p_class_ids)
    AND sr.status = 'ready';

  IF v_ready_count <> array_length(p_class_ids, 1) THEN
    RAISE EXCEPTION 'All selected classes must have ready (unpaid) salary records.';
  END IF;

  v_invoice_no := public.next_counter(p_college_id, 'SAL', to_char(v_month, 'YYYY-MM'));

  INSERT INTO public.invoices (
    college_id, invoice_no, teacher_id, month, total, deposit_date, method
  ) VALUES (
    p_college_id, v_invoice_no, p_teacher_id, v_month, v_total, p_deposit_date, p_method
  )
  RETURNING * INTO v_invoice;

  INSERT INTO public.invoice_lines (
    college_id, invoice_id, class_id, student_count, sessions_held, sessions_required, amount
  )
  SELECT
    p_college_id,
    v_invoice.id,
    sr.class_id,
    sr.student_count,
    sr.held,
    sr.required,
    sr.amount
  FROM public.salary_records sr
  WHERE sr.college_id = p_college_id
    AND sr.teacher_id = p_teacher_id
    AND sr.month = v_month
    AND sr.class_id = ANY(p_class_ids);

  UPDATE public.salary_records
  SET status = 'paid',
      invoice_id = v_invoice.id,
      updated_at = now()
  WHERE college_id = p_college_id
    AND teacher_id = p_teacher_id
    AND month = v_month
    AND class_id = ANY(p_class_ids);

  INSERT INTO public.audit_log (college_id, who, action, before, after)
  VALUES (
    p_college_id,
    COALESCE(auth.uid()::text, 'system'),
    'pay_teacher',
    NULL,
    to_jsonb(v_invoice)
  );

  RETURN v_invoice;
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. start_next_year(college_id, from_year)
-- Creates next year, promotes students +1 grade (Grade 13 -> finished),
-- teachers carry over (college-level), nothing else copied, 2nd run refused.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.start_next_year(
  p_college_id uuid,
  p_from_year uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_from public.academic_years;
  v_next_label text;
  v_next_year_id uuid;
  v_promoted integer := 0;
  v_finished integer := 0;
BEGIN
  IF NOT public.is_owner(p_college_id) THEN
    RAISE EXCEPTION 'Unauthorized: only college owners can start the next academic year.';
  END IF;

  SELECT * INTO v_from
  FROM public.academic_years
  WHERE college_id = p_college_id AND id = p_from_year
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Source academic year not found.';
  END IF;

  IF v_from.finished = true THEN
    RAISE EXCEPTION 'Academic year % has already been promoted. Promotion cannot run twice.', v_from.label;
  END IF;

  IF v_from.label ~ '^\d{4}$' THEN
    v_next_label := (v_from.label::int + 1)::text;
  ELSE
    RAISE EXCEPTION 'Academic year label "%" must be a 4-digit year to auto-promote.', v_from.label;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.academic_years
    WHERE college_id = p_college_id AND label = v_next_label
  ) THEN
    RAISE EXCEPTION 'Target academic year % already exists. Promotion cannot run twice.', v_next_label;
  END IF;

  UPDATE public.academic_years
  SET finished = true, is_active = false, updated_at = now()
  WHERE id = v_from.id AND college_id = p_college_id;

  INSERT INTO public.academic_years (college_id, label, is_active, finished)
  VALUES (p_college_id, v_next_label, true, false)
  RETURNING id INTO v_next_year_id;

  -- Promote Grade 1..12 -> Grade N+1 (active)
  INSERT INTO public.student_years (college_id, year_id, student_id, grade_id, status)
  SELECT
    p_college_id,
    v_next_year_id,
    sy.student_id,
    next_g.id,
    'active'
  FROM public.student_years sy
  JOIN public.grades g ON g.college_id = sy.college_id AND g.id = sy.grade_id
  JOIN public.grades next_g ON next_g.college_id = sy.college_id AND next_g.number = g.number + 1
  WHERE sy.college_id = p_college_id
    AND sy.year_id = p_from_year
    AND sy.status = 'active'
    AND g.number < 13;

  GET DIAGNOSTICS v_promoted = ROW_COUNT;

  -- Grade 13 students become finished
  INSERT INTO public.student_years (college_id, year_id, student_id, grade_id, status)
  SELECT
    p_college_id,
    v_next_year_id,
    sy.student_id,
    g.id,
    'finished'
  FROM public.student_years sy
  JOIN public.grades g ON g.college_id = sy.college_id AND g.id = sy.grade_id
  WHERE sy.college_id = p_college_id
    AND sy.year_id = p_from_year
    AND sy.status = 'active'
    AND g.number >= 13;

  GET DIAGNOSTICS v_finished = ROW_COUNT;

  INSERT INTO public.audit_log (college_id, who, action, before, after)
  VALUES (
    p_college_id,
    COALESCE(auth.uid()::text, 'system'),
    'start_next_year',
    jsonb_build_object('from_year_id', p_from_year, 'from_label', v_from.label),
    jsonb_build_object('to_year_id', v_next_year_id, 'to_label', v_next_label, 'promoted', v_promoted, 'finished', v_finished)
  );

  RETURN jsonb_build_object(
    'from_year_id', p_from_year,
    'to_year_id', v_next_year_id,
    'to_year_label', v_next_label,
    'promoted_count', v_promoted,
    'finished_count', v_finished
  );
END;
$$;
