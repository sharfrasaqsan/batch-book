# Tutorial College Manager

Multi-tenant tutorial college management platform built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **Supabase (Postgres, Auth, Storage, RLS)**, **Web Push (VAPID)**, and **Vercel**.

## Features
- **Multi-College Isolation**: One shared Supabase project with `college_id` on every tenant table, composite foreign keys, and strict Row Level Security (`RLS`) policies.
- **Platform Super Admin (`/platform`)**: Manage colleges, initial owners, suspend/reactivate colleges, manage super admins, and inspect platform audit activity without access to college student, fee, salary, or timetable data.
- **Owner Portal (`/owner`)**: Academic years & grade promotion, grades & subjects, teachers & photo uploads, students (50/page cursor pagination, immutable `joined_at`, admission fees), classes & versioned terms, timetable slots & make-ups with clash detection, fee collection & receipts, teacher salary payout & invoices, and monthly reports + PDFs.
- **Teacher Portal (`/teacher`)**: Today's schedule, weekly timetable, marking window (with 3-day lock & correction requests), own classes & student rosters, and salary/invoice history.

---

## Environment Variables

Copy `.env.example` to `.env.local` and fill in:

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (`Project Settings -> API`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public anon key (`Project Settings -> API`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-only; never expose to browser) |
| `NEXT_PUBLIC_SITE_URL` | Base URL for auth reset/invite links and canonical SEO URLs (e.g. `http://localhost:3000`) |
| `NEXT_PUBLIC_PRODUCT_NAME` | Public product name on the marketing site (default `Tutorial College Manager`) |
| `NEXT_PUBLIC_CONTACT_WHATSAPP` | WhatsApp number (with country code) for the "Book a demo" `wa.me` button; hidden if unset |
| `NEXT_PUBLIC_CONTACT_PHONE` | Optional support phone number shown in the marketing footer; hidden if unset |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Optional support email shown in the marketing footer and legal pages; hidden if unset |
| `NEXT_PUBLIC_SUPABASE_REGION` | Supabase database region displayed on `/privacy` |
| `NEXT_PUBLIC_DEFAULT_CURRENCY` | Default currency (`LKR`) |
| `NEXT_PUBLIC_TIMEZONE` | Default college timezone (`Asia/Colombo`) |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Web Push public key (`npx web-push generate-vapid-keys`) |
| `VAPID_PRIVATE_KEY` | Web Push private key |
| `VAPID_SUBJECT` | Contact URI for Web Push (`mailto:...`) |
| `CRON_SECRET` | Bearer secret protecting `GET/POST /api/cron/daily` |
| `SUPER_ADMIN_EMAIL` | Email for initial super admin bootstrap |
| `SUPER_ADMIN_PASSWORD` | Password for initial super admin bootstrap (min 8 chars) |
| `SUPER_ADMIN_NAME` | Display name for initial super admin |
| `PLATFORM_BANK_DETAILS` | Optional fallback bank transfer instructions (primary source is `platform_settings` in `/platform/settings`; never hardcode bank details in source code) |

---

## Local Setup & Supabase Migrations

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Link & push migrations with the Supabase CLI**:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
   This applies the SQL migrations in `supabase/migrations/`:
   - `20261204000001_multitenant_schema.sql` — multi-tenant tables, composite FKs, immutable `joined_at` trigger, overlap exclusion constraint, and `create_college_defaults`.
   - `20261204000002_rls_policies.sql` — `SECURITY DEFINER` helpers, RLS policies on all 25 `public` tables, `teacher_class_students` & `platform_college_counts` views, and private `college-assets` Storage bucket policies.
   - `20261204000003_rpc_functions.sql` — transactional Postgres RPC functions (`create_slot`, `update_slot`, `create_makeup_session`, `next_counter`, `mark_session`, `approve_correction`, `generate_fee_records`, `recalculate_salary`, `pay_teacher`, `start_next_year`).

3. **Configure Supabase Auth**:
   Follow [docs/SUPABASE_AUTH.md](docs/SUPABASE_AUTH.md) to disable public signups, configure redirect URLs (`/reset-password`), and set rate limits.

4. **Create the first Super Admin**:
   ```bash
   node --experimental-strip-types scripts/create-super-admin.ts
   ```

5. **Create your first College**:
   - Start the app (`npm run dev`), sign in at `/login` with the super admin account, and open `/platform`.
   - Click **Create College** and enter the college name, slug, timezone, and initial owner's full name & email.
   - The server provisions the college, seeds Grades 1–13 and the first academic year, creates/reuses the owner account, and sends the password-setup email.

---

## Running Tests & Checks

```bash
npm run lint
npx tsc --noEmit
npm run test:rules
npm run test:unit
npm run build
```

---

## Backups & Operations
- **Database Backups**: Enable automated daily backups (and Point-in-Time Recovery for production) in **Supabase Dashboard → Database → Backups**, or run `npx supabase db dump -f backup.sql` before major releases.
- **Daily Cron**: `vercel.json` invokes `/api/cron/daily` with `Authorization: Bearer $CRON_SECRET`. Each active college runs in its own timezone and error boundary.

---

## Production Runbook

### 1. Deploy
1. Verify all checks pass locally: `npm run lint`, `npx tsc --noEmit`, `npm run test:rules`, `npm test`, `npm run build`.
2. Apply any new SQL files in `supabase/migrations/` to the **production** Supabase project (`npx supabase db push` or Supabase SQL Editor in filename order). Never run `supabase db reset` or destructive SQL on production.
3. Push to `main` (`git push origin main`). Vercel automatically builds and deploys to production.
4. Verify `GET https://<your-domain>/api/health` returns `200 OK` (`status: "ok"`).

### 2. Roll Back
- **Application code:** In **Vercel Dashboard → Deployments**, select the previous healthy production deployment, open `...` → **Promote to Production** (or **Redeploy**).
- **Database:** Never run destructive `DROP` / `TRUNCATE` / `reset` commands on production. Forward-fix any schema issue with a new additive migration.

### 3. When Daily Cron Fails
1. Check `/platform` (Super Admin → **Colleges** → Daily Cron banner) and **Vercel Dashboard → Logs** filtered by `/api/cron/daily`.
2. Verify `CRON_SECRET` is set in Vercel Production environment variables and matches the `Authorization: Bearer <secret>` header.
3. Each college runs inside its own `try/catch`; a single college failure does not stop other colleges. Re-trigger manually if needed:
   ```bash
   curl -H "Authorization: Bearer $CRON_SECRET" https://<your-domain>/api/cron/daily
   ```

### 4. Restoring a Backup
1. In **Supabase Dashboard → Database → Backups**, select the target daily backup or Point-in-Time Recovery timestamp.
2. Restore to a **new** staging project first to verify data integrity, or follow Supabase's guided restore flow during a scheduled maintenance window. Never run `db reset` on the live production database.

### 5. Adding a Super Admin
- **Via UI:** Sign in as an existing Super Admin, go to `/platform/admins`, enter the user's name and email, and click **Add Super Admin**.
- **First-time CLI bootstrap:** Set `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`, and `SUPER_ADMIN_NAME` in `.env.local` pointing to the target Supabase project, then run:
  ```bash
  node --experimental-strip-types scripts/create-super-admin.ts
  ```
  Sign in immediately and change the initial password via `/reset-password`.

### 6. Locking and Unlocking a College
- **Automatic subscription lock:** `college_access_state(college_id)` automatically returns `locked` when `today > paid_through + grace_days` (or `trial_ends_on + grace_days`). Both `requireCollegeRole` and RLS (`is_member`) block all tenant data routes while keeping **Owner → More → Subscription** accessible.
- **Unlock after payment:** In `/platform/colleges/<id>`, click **Record Payment** (or **Adjust Dates** / **Mark Complimentary**) — access restores immediately.
- **Emergency Suspend / Reactivate:** In `/platform/colleges/<id>`, click **Suspend College** (blocks all owners and teachers immediately) or **Reactivate College**.
