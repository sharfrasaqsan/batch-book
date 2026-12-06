-- Step Z Item 1: Durable rate limit table for public forms

CREATE TABLE IF NOT EXISTS public.public_rate_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_key text NOT NULL,
  ip_hash text NOT NULL,
  identity_hash text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_public_rate_limits_ip_time
  ON public.public_rate_limits (route_key, ip_hash, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_public_rate_limits_identity_time
  ON public.public_rate_limits (route_key, identity_hash, created_at DESC);

ALTER TABLE public.public_rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.public_rate_limits FROM anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'public_rate_limits'
      AND policyname = 'service_role_only_public_rate_limits'
  ) THEN
    CREATE POLICY "service_role_only_public_rate_limits"
      ON public.public_rate_limits FOR ALL
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;
