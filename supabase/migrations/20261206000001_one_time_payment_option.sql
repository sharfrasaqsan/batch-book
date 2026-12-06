-- ============================================================================
-- Tutorial College Manager - Step O: One-Time Payment Option & Reversal Snapshots
-- Additive migration after 20261205000001_update_plan_pricing.sql
-- ============================================================================

-- 1. Plans: add one-time price & optional term (NULL = lifetime)
ALTER TABLE public.plans
  ADD COLUMN IF NOT EXISTS price_one_time numeric(12,2) NULL
    CHECK (price_one_time IS NULL OR price_one_time >= 0),
  ADD COLUMN IF NOT EXISTS one_time_term_months integer NULL
    CHECK (one_time_term_months IS NULL OR one_time_term_months > 0);

-- Owner-configured values: Starter = 60000 lifetime, Growth/Unlimited = NULL
UPDATE public.plans
SET price_one_time = 60000.00, one_time_term_months = NULL
WHERE lower(name) = 'starter';

UPDATE public.plans
SET price_one_time = NULL, one_time_term_months = NULL
WHERE lower(name) IN ('growth', 'unlimited');

-- 2. Subscriptions: allow 'one_time' billing_cycle and add is_lifetime
ALTER TABLE public.subscriptions
  DROP CONSTRAINT IF EXISTS subscriptions_billing_cycle_check;

ALTER TABLE public.subscriptions
  ADD CONSTRAINT subscriptions_billing_cycle_check
  CHECK (billing_cycle IN ('monthly', 'yearly', 'one_time'));

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS is_lifetime boolean NOT NULL DEFAULT false;

-- 3. Subscription Payments: billing_cycle snapshot + previous subscription state for exact reversal
ALTER TABLE public.subscription_payments
  ADD COLUMN IF NOT EXISTS billing_cycle text NULL
    CHECK (billing_cycle IS NULL OR billing_cycle IN ('monthly', 'yearly', 'one_time')),
  ADD COLUMN IF NOT EXISTS prev_billing_cycle text NULL,
  ADD COLUMN IF NOT EXISTS prev_status text NULL,
  ADD COLUMN IF NOT EXISTS prev_paid_through date NULL,
  ADD COLUMN IF NOT EXISTS prev_is_lifetime boolean NULL,
  ADD COLUMN IF NOT EXISTS prev_price numeric(12,2) NULL,
  ADD COLUMN IF NOT EXISTS prev_anchor_date date NULL,
  ADD COLUMN IF NOT EXISTS prev_current_period_start date NULL,
  ADD COLUMN IF NOT EXISTS prev_is_complimentary boolean NULL;

-- 4. Period math: handle 'one_time' with optional term_months (NULL = lifetime -> NULL)
DROP FUNCTION IF EXISTS public.compute_subscription_period_to(date, text, integer);

CREATE OR REPLACE FUNCTION public.compute_subscription_period_to(
  p_anchor_date date,
  p_billing_cycle text,
  p_cycles integer,
  p_term_months integer DEFAULT NULL
)
RETURNS date
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN p_billing_cycle = 'one_time' THEN
      CASE
        WHEN p_term_months IS NULL THEN NULL::date
        ELSE ((p_anchor_date + make_interval(months => p_term_months * p_cycles))::date - 1)
      END
    WHEN p_billing_cycle = 'yearly' THEN
      ((p_anchor_date + make_interval(years => p_cycles))::date - 1)
    ELSE
      ((p_anchor_date + make_interval(months => p_cycles))::date - 1)
  END;
$$;

-- 5. Access state priority:
--    suspended > complimentary > lifetime (active) > paid_through (active) > trial > grace > locked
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
    is_lifetime,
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

  IF v_sub.is_lifetime THEN
    RETURN 'active';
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
