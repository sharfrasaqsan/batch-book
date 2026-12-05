-- ============================================================================
-- Tutorial College Manager - Step S: Platform Subscriptions & Billing
-- Manual bank/cash subscriptions, SQL access state, period math & RLS.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Tables
-- ----------------------------------------------------------------------------

CREATE TABLE public.plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  price_monthly numeric(12,2) NOT NULL CHECK (price_monthly >= 0),
  price_yearly numeric(12,2) NOT NULL CHECK (price_yearly >= 0),
  max_students integer NULL CHECK (max_students IS NULL OR max_students > 0),
  active boolean NOT NULL DEFAULT true,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL UNIQUE REFERENCES public.colleges(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.plans(id) ON DELETE RESTRICT,
  billing_cycle text NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'yearly')),
  price numeric(12,2) NOT NULL CHECK (price >= 0),
  status text NOT NULL DEFAULT 'trial' CHECK (status IN ('trial', 'active', 'cancelled')),
  is_complimentary boolean NOT NULL DEFAULT false,
  trial_ends_on date NULL,
  anchor_date date NULL,
  current_period_start date NULL,
  paid_through date NULL,
  cancelled_at timestamptz NULL,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.subscription_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  subscription_id uuid NOT NULL REFERENCES public.subscriptions(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL,
  method text NOT NULL CHECK (method IN ('bank', 'cash', 'other')),
  reference text NOT NULL DEFAULT '',
  paid_on date NOT NULL,
  periods_covered integer NOT NULL DEFAULT 1,
  period_from date NULL,
  period_to date NULL,
  receipt_no text NOT NULL UNIQUE,
  recorded_by text NOT NULL,
  is_reversal boolean NOT NULL DEFAULT false,
  reverses_payment_id uuid NULL REFERENCES public.subscription_payments(id),
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.platform_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  business_name text NOT NULL DEFAULT 'Tutorial College Manager',
  address text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  logo_path text NULL,
  bank_details text NOT NULL DEFAULT '',
  trial_days integer NOT NULL DEFAULT 14 CHECK (trial_days >= 0),
  grace_days integer NOT NULL DEFAULT 7 CHECK (grace_days >= 0),
  reminder_days text NOT NULL DEFAULT '7,3,1',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.platform_counters (
  key text PRIMARY KEY,
  last_seq integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.subscription_reminder_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id uuid NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  reminder_key text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (college_id, reminder_key)
);

CREATE INDEX idx_subscriptions_college ON public.subscriptions (college_id);
CREATE INDEX idx_subscriptions_plan ON public.subscriptions (plan_id);
CREATE INDEX idx_sub_payments_college_paid ON public.subscription_payments (college_id, paid_on DESC);
CREATE INDEX idx_sub_payments_receipt ON public.subscription_payments (receipt_no);
CREATE INDEX idx_sub_reminder_college_key ON public.subscription_reminder_log (college_id, reminder_key);

-- Updated_at triggers
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'plans',
    'subscriptions',
    'subscription_payments',
    'platform_settings',
    'platform_counters',
    'subscription_reminder_log'
  ]
  LOOP
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- Prevent edits or deletes on subscription_payments (append-only ledger; mistakes fixed via reversing entry)
CREATE OR REPLACE FUNCTION public.prevent_subscription_payment_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'subscription_payments are immutable; record a reversing entry instead';
END;
$$;

CREATE TRIGGER trg_subscription_payments_immutable
  BEFORE UPDATE OR DELETE ON public.subscription_payments
  FOR EACH ROW EXECUTE FUNCTION public.prevent_subscription_payment_mutation();

-- Allow platform-level audit_log entries (e.g. plans, platform_settings) with NULL college_id
ALTER TABLE public.audit_log ALTER COLUMN college_id DROP NOT NULL;

-- ----------------------------------------------------------------------------
-- 2. Default Seed Rows (idempotent)
-- ----------------------------------------------------------------------------
INSERT INTO public.platform_settings (id, business_name, trial_days, grace_days, reminder_days)
VALUES (1, 'Tutorial College Manager', 14, 7, '7,3,1')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.plans (name, price_monthly, price_yearly, max_students, active, sort)
VALUES
  ('Starter', 5000.00, 50000.00, 100, true, 1),
  ('Growth', 10000.00, 100000.00, 300, true, 2),
  ('Unlimited', 20000.00, 200000.00, NULL, true, 3)
ON CONFLICT (name) DO NOTHING;

-- Backfill any existing colleges without a subscription row as complimentary
-- so pre-existing colleges are not unexpectedly locked out.
INSERT INTO public.subscriptions (
  college_id, plan_id, billing_cycle, price, status, is_complimentary, notes
)
SELECT
  c.id,
  p.id,
  'monthly',
  p.price_monthly,
  'active',
  true,
  'Auto-provisioned for existing college'
FROM public.colleges c
CROSS JOIN LATERAL (
  SELECT id, price_monthly FROM public.plans ORDER BY sort ASC, created_at ASC LIMIT 1
) p
WHERE NOT EXISTS (
  SELECT 1 FROM public.subscriptions s WHERE s.college_id = c.id
);

-- ----------------------------------------------------------------------------
-- 3. SQL Period Math, Receipt Counter & Access State Functions
-- ----------------------------------------------------------------------------

-- Computes inclusive end date from anchor_date + n whole cycles (never drifts on month-ends)
CREATE OR REPLACE FUNCTION public.compute_subscription_period_to(
  p_anchor_date date,
  p_billing_cycle text,
  p_cycles integer
)
RETURNS date
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN p_billing_cycle = 'yearly' THEN
      ((p_anchor_date + make_interval(years => p_cycles))::date - 1)
    ELSE
      ((p_anchor_date + make_interval(months => p_cycles))::date - 1)
  END;
$$;

-- Atomic platform receipt counter: PLT-YYYY-NNNNN (no college_id)
CREATE OR REPLACE FUNCTION public.next_platform_receipt_no(
  p_year integer DEFAULT EXTRACT(YEAR FROM CURRENT_DATE)::integer
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_key text := 'plt_receipt_' || p_year::text;
  v_seq integer;
BEGIN
  INSERT INTO public.platform_counters (key, last_seq)
  VALUES (v_key, 1)
  ON CONFLICT (key) DO UPDATE
    SET last_seq = public.platform_counters.last_seq + 1
  RETURNING last_seq INTO v_seq;

  RETURN 'PLT-' || p_year::text || '-' || lpad(v_seq::text, 5, '0');
END;
$$;

-- Computes access state for a college using today in the college's timezone.
-- Never depends on cron.
-- Priority: suspended > complimentary > active (paid_through) > trial > grace > locked
CREATE OR REPLACE FUNCTION public.college_access_state(
  p_college_id uuid,
  p_now timestamptz DEFAULT now()
)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_col_status text;
  v_col_tz text;
  v_today date;
  v_sub record;
  v_grace_days integer := 7;
  v_grace_anchor date;
BEGIN
  SELECT status, timezone
  INTO v_col_status, v_col_tz
  FROM public.colleges
  WHERE id = p_college_id;

  IF NOT FOUND OR v_col_status = 'suspended' THEN
    RETURN 'suspended';
  END IF;

  SELECT COALESCE(grace_days, 7)
  INTO v_grace_days
  FROM public.platform_settings
  WHERE id = 1;

  v_today := (p_now AT TIME ZONE COALESCE(NULLIF(v_col_tz, ''), 'Asia/Colombo'))::date;

  SELECT
    is_complimentary,
    status,
    trial_ends_on,
    paid_through
  INTO v_sub
  FROM public.subscriptions
  WHERE college_id = p_college_id;

  IF NOT FOUND THEN
    RETURN 'locked';
  END IF;

  IF v_sub.is_complimentary THEN
    RETURN 'complimentary';
  END IF;

  IF v_sub.paid_through IS NOT NULL AND v_today <= v_sub.paid_through THEN
    RETURN 'active';
  END IF;

  IF v_sub.trial_ends_on IS NOT NULL AND v_today <= v_sub.trial_ends_on THEN
    RETURN 'trial';
  END IF;

  v_grace_anchor := COALESCE(v_sub.paid_through, v_sub.trial_ends_on);
  IF v_grace_anchor IS NOT NULL AND v_today <= (v_grace_anchor + v_grace_days) THEN
    RETURN 'grace';
  END IF;

  RETURN 'locked';
END;
$$;

-- Helper for owner subscription-only read access even when locked or suspended
CREATE OR REPLACE FUNCTION public.is_college_owner_any_state(p_college_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.memberships m
    WHERE m.user_id = auth.uid()
      AND m.college_id = p_college_id
      AND m.role = 'owner'
      AND m.active = true
  );
$$;

-- Update is_member & my_teacher_id so RLS enforces locked/suspended access on all tenant data
CREATE OR REPLACE FUNCTION public.is_member(
  p_college_id uuid,
  p_roles text[] DEFAULT ARRAY['owner', 'teacher']
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.memberships m
    JOIN public.colleges c ON c.id = m.college_id
    WHERE m.user_id = auth.uid()
      AND m.college_id = p_college_id
      AND m.active = true
      AND c.status = 'active'
      AND m.role = ANY(p_roles)
      AND public.college_access_state(p_college_id) IN ('trial', 'active', 'grace', 'complimentary')
  );
$$;

CREATE OR REPLACE FUNCTION public.my_teacher_id(p_college_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT t.id
  FROM public.teachers t
  JOIN public.colleges c ON c.id = t.college_id
  WHERE t.college_id = p_college_id
    AND t.user_id = auth.uid()
    AND t.active = true
    AND c.status = 'active'
    AND public.college_access_state(p_college_id) IN ('trial', 'active', 'grace', 'complimentary')
  LIMIT 1;
$$;

-- ----------------------------------------------------------------------------
-- 4. Row-Level Security (RLS) on All New Tables
-- ----------------------------------------------------------------------------
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_reminder_log ENABLE ROW LEVEL SECURITY;

-- plans: super admin full access; active owners can read plans; teachers/anon read nothing
CREATE POLICY plans_super_admin_all ON public.plans
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

CREATE POLICY plans_owner_select ON public.plans
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.memberships m
      WHERE m.user_id = auth.uid()
        AND m.role = 'owner'
        AND m.active = true
    )
  );

-- subscriptions: super admin full access; owner reads ONLY their own college subscription (even if locked/suspended)
CREATE POLICY subscriptions_super_admin_all ON public.subscriptions
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

CREATE POLICY subscriptions_owner_select ON public.subscriptions
  FOR SELECT TO authenticated
  USING (public.is_college_owner_any_state(college_id));

-- subscription_payments: super admin select & insert only (immutable); owner reads ONLY their own college payments
CREATE POLICY subscription_payments_super_admin_select ON public.subscription_payments
  FOR SELECT TO authenticated
  USING (public.is_super_admin());

CREATE POLICY subscription_payments_super_admin_insert ON public.subscription_payments
  FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin());

CREATE POLICY subscription_payments_owner_select ON public.subscription_payments
  FOR SELECT TO authenticated
  USING (public.is_college_owner_any_state(college_id));

-- platform_settings: super admin full access; active owners can read (bank details, grace_days, branding)
CREATE POLICY platform_settings_super_admin_all ON public.platform_settings
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

CREATE POLICY platform_settings_owner_select ON public.platform_settings
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.memberships m
      WHERE m.user_id = auth.uid()
        AND m.role = 'owner'
        AND m.active = true
    )
  );

-- platform_counters: super admin only
CREATE POLICY platform_counters_super_admin_all ON public.platform_counters
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- subscription_reminder_log: super admin only
CREATE POLICY subscription_reminder_log_super_admin_all ON public.subscription_reminder_log
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- Revoke anon privileges on all new tables and functions
REVOKE ALL ON TABLE
  public.plans,
  public.subscriptions,
  public.subscription_payments,
  public.platform_settings,
  public.platform_counters,
  public.subscription_reminder_log
FROM anon;

REVOKE ALL ON FUNCTION public.next_platform_receipt_no(integer) FROM anon, public;
REVOKE ALL ON FUNCTION public.college_access_state(uuid, timestamptz) FROM anon, public;
REVOKE ALL ON FUNCTION public.is_college_owner_any_state(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.next_platform_receipt_no(integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.college_access_state(uuid, timestamptz) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_college_owner_any_state(uuid) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 5. Storage Bucket for Platform Assets (`platform-assets`)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('platform-assets', 'platform-assets', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY platform_assets_super_admin_all ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'platform-assets' AND public.is_super_admin())
  WITH CHECK (bucket_id = 'platform-assets' AND public.is_super_admin());

CREATE POLICY platform_assets_owner_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'platform-assets'
    AND EXISTS (
      SELECT 1 FROM public.memberships m
      WHERE m.user_id = auth.uid() AND m.role = 'owner' AND m.active = true
    )
  );
