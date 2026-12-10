-- Allow teachers to insert their own correction_requests in their active college
DROP POLICY IF EXISTS correction_requests_teacher_insert ON public.correction_requests;

CREATE POLICY correction_requests_teacher_insert ON public.correction_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_member(college_id, ARRAY['teacher'])
    AND teacher_id = public.my_teacher_id(college_id)
  );
