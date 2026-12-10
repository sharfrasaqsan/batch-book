-- Per-college Public Site Template toggle (Super Admin ON/OFF) + Unlimited plan inclusion

ALTER TABLE public.colleges
  ADD COLUMN IF NOT EXISTS public_site_enabled boolean NOT NULL DEFAULT false;

ALTER TABLE public.plans
  ADD COLUMN IF NOT EXISTS public_site_enabled boolean NOT NULL DEFAULT false;

UPDATE public.plans
SET public_site_enabled = true
WHERE lower(name) = 'unlimited';

-- Enable public_site_enabled for existing colleges already on Unlimited or complimentary
UPDATE public.colleges c
SET public_site_enabled = true
FROM public.subscriptions s
LEFT JOIN public.plans p ON p.id = s.plan_id
WHERE s.college_id = c.id
  AND (s.is_complimentary = true OR lower(coalesce(p.name, '')) = 'unlimited');
