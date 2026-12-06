-- Step Z Item 2: Per-college room_count (1..20, default 3) and dynamic clash enforcement

ALTER TABLE public.colleges
  ADD COLUMN IF NOT EXISTS room_count integer NOT NULL DEFAULT 3;

ALTER TABLE public.colleges
  DROP CONSTRAINT IF EXISTS colleges_room_count_check;

ALTER TABLE public.colleges
  ADD CONSTRAINT colleges_room_count_check CHECK (room_count BETWEEN 1 AND 20);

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
  v_room_count integer;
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

  SELECT COALESCE(c.room_count, 3) INTO v_room_count
  FROM public.colleges c
  WHERE c.id = p_college_id;
  v_room_count := GREATEST(1, LEAST(20, COALESCE(v_room_count, 3)));

  SELECT c.name INTO v_class_name
  FROM public.classes c
  WHERE c.college_id = p_college_id AND c.id = p_class_id;

  SELECT t.full_name INTO v_teacher_name
  FROM public.teachers t
  WHERE t.college_id = p_college_id AND t.id = p_teacher_id;

  v_day_label := COALESCE(
    CASE
      WHEN p_session_date IS NOT NULL THEN to_char(p_session_date, 'Mon DD, YYYY')
      ELSE (ARRAY['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'])[p_weekday + 1]
    END,
    'that day'
  );

  -- Rule 1: Teacher overlap conflict
  IF p_session_date IS NOT NULL THEN
    SELECT
      c.name AS class_name,
      s.start_time,
      s.end_time
    INTO v_conflict
    FROM public.sessions s
    JOIN public.classes c ON c.id = s.class_id
    WHERE s.college_id = p_college_id
      AND s.session_date = p_session_date
      AND s.status IN ('scheduled', 'held')
      AND (p_exclude_session_id IS NULL OR s.id <> p_exclude_session_id)
      AND (
        s.teacher_id = p_teacher_id
        OR EXISTS (
          SELECT 1 FROM public.class_teachers ct
          WHERE ct.class_id = s.class_id AND ct.teacher_id = p_teacher_id
        )
      )
      AND s.start_time < p_end_time
      AND p_start_time < s.end_time
    LIMIT 1;
  ELSE
    SELECT
      c.name AS class_name,
      sl.start_time,
      sl.end_time
    INTO v_conflict
    FROM public.slots sl
    JOIN public.classes c ON c.id = sl.class_id
    WHERE sl.college_id = p_college_id
      AND sl.weekday = p_weekday
      AND (p_exclude_slot_id IS NULL OR sl.id <> p_exclude_slot_id)
      AND (p_valid_from IS NULL OR sl.valid_to >= p_valid_from)
      AND (p_valid_to IS NULL OR sl.valid_from <= p_valid_to)
      AND (
        c.teacher_id = p_teacher_id
        OR EXISTS (
          SELECT 1 FROM public.class_teachers ct
          WHERE ct.class_id = c.id AND ct.teacher_id = p_teacher_id
        )
      )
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

  -- Rule 3: At most v_room_count concurrent classes at any instant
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

      IF v_active_count > v_room_count THEN
        RETURN jsonb_build_object(
          'has_clash', true,
          'message', CASE
            WHEN v_room_count = 1 THEN 'Another class already runs at that time. This college has 1 classroom.'
            ELSE format('%s classes already run at that time. We currently have %s classrooms.', v_room_count, v_room_count)
          END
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

      IF v_active_count > v_room_count THEN
        RETURN jsonb_build_object(
          'has_clash', true,
          'message', CASE
            WHEN v_room_count = 1 THEN 'Another class already runs at that time. This college has 1 classroom.'
            ELSE format('%s classes already run at that time. We currently have %s classrooms.', v_room_count, v_room_count)
          END
        );
      END IF;
    END LOOP;
  END IF;

  RETURN jsonb_build_object('has_clash', false);
END;
$$;
