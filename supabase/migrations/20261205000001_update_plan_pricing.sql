-- Update plan pricing to 1,000 / 1,500 / 2,000 LKR monthly with 10% annual discount
UPDATE public.plans
SET price_monthly = 1000, price_yearly = 10800
WHERE lower(name) = 'starter';

UPDATE public.plans
SET price_monthly = 1500, price_yearly = 16200
WHERE lower(name) = 'growth';

UPDATE public.plans
SET price_monthly = 2000, price_yearly = 21600
WHERE lower(name) = 'unlimited';
