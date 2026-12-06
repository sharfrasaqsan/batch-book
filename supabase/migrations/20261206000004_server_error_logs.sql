-- Step Z Item 5: Lightweight server-side error monitoring table

CREATE TABLE IF NOT EXISTS public.server_error_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL,
  message text NOT NULL,
  stack text,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_server_error_logs_created_at
  ON public.server_error_logs (created_at DESC);

ALTER TABLE public.server_error_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.server_error_logs FROM anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'server_error_logs'
      AND policyname = 'service_role_only_server_error_logs'
  ) THEN
    CREATE POLICY "service_role_only_server_error_logs"
      ON public.server_error_logs FOR ALL
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;
