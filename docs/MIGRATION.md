# Migration Plan: Firebase v1 → Multi-Tenant Supabase (Postgres + Auth + Storage + Web Push)

- **Baseline Tag (Restorable):** `firebase-v1-final` (on `main`)
- **Migration Branch:** `supabase-multitenant`
- **Target Stack:** Next.js (App Router, TypeScript strict), Tailwind CSS, Supabase (Postgres, Auth, Storage) as ONE shared multi-tenant project, Vercel (hosting + cron), Web Push (`web-push` + VAPID). No Firebase, no public website, no contact form, no CAPTCHA.

---

## 1. Inventory Summary

### A. Files Importing `firebase` / `firebase-admin` / Firebase Wrappers (90 files)
- **App Pages (4):** `app/login/page.tsx`, `app/(owner)/owner/more/page.tsx`, `app/(owner)/owner/more/profile/page.tsx`, `app/(teacher)/teacher/more/page.tsx`
- **Components (1):** `components/notifications/PushPermissionPrompt.tsx`
- **API Routes (60 of 63):** all `app/api/**/route.ts(x)` except `app/api/auth/logout/route.ts`, `app/api/auth/me/route.ts`, `app/api/health/route.ts`, `app/api/owner/reports/data/route.ts` (note: `reports/data` uses `lib/reports.ts` which imports `firebase-admin`).
- **Libraries (19):**
  - Core clients/wrappers: `lib/firebase.ts`, `lib/firebase-admin.ts`, `lib/firestore-metrics.ts`, `lib/fcm-client.ts`, `lib/client-auth.ts`, `lib/auth.ts`
  - DB-coupled domain/service modules: `lib/active-year.ts`, `lib/audit.ts`, `lib/email.ts`, `lib/fees.ts`, `lib/fee-sync.ts`, `lib/notifications.ts`, `lib/public-data.ts`, `lib/reports.ts`, `lib/salary.ts`, `lib/salary-recalc.ts`
  - Tests: `lib/public-data.test.ts`, `lib/security-rules.test.ts`
- **Scripts & Rules Tests (3):** `scripts/create-owner.ts`, `scripts/create-test-teacher.ts`, `tests/rules/firestore.rules.test.ts`

### B. API Routes (63 total)
- **Auth & System (5):** `/api/auth/session`, `/api/auth/me`, `/api/auth/logout`, `/api/health`, `/api/cron/daily`
- **Notifications (4):** `/api/notifications`, `/api/notifications/[id]/read`, `/api/notifications/read-all`, `/api/notifications/fcm-token` *(replace with `/api/notifications/push-subscription`)*
- **Public (1 — to remove):** `/api/public/contact`
- **Shared Salaries PDF (1):** `/api/salaries/invoice/[invoiceNo]/pdf`
- **Owner (43):** `dashboard`, `classes` (`GET/POST`, `[id]`, `enrolments`, `enrolments/[studentId]`, `terms`), `students` (`GET/POST`, `[id]`), `teachers` (`GET/POST`, `[id]`, `[id]/status`, `photo`), `timetable` (`slots`, `slots/[id]`, `sessions`, `clash-check`), `fees` (`GET`, `[id]`, `admission`, `admission/[studentId]`, `batch-mark-paid`, `collect-split`, `pending`, `receipt/[receiptNo]`, `receipt/[receiptNo]/pdf`, `receipt/student/pdf`), `salaries` (`GET`, `pay`), `reports` (`data`, `pdf`), `requests` (`GET`, `[id]/resolve`), `messages` (`GET`, `[id]` — *to remove*), `settings` (`academic`, `college`, `college/logo`, `institution`, `public-site` — *remove `public-site`*), `years` (`GET/POST`, `select`, `start-next-year`, `[year]`), `teaching-mode`
- **Teacher (9):** `today`, `classes`, `profile`, `salaries`, `sessions/[id]/mark`, `sessions/[id]/correction-request`, `sessions/makeup`, `timetable/slots`, `timetable/slots/[id]`

### C. Public Website & Firebase-Only Files (to remove or replace)
- **Public Website UI & API (remove):**
  - `app/(public)/layout.tsx`, `page.tsx`, `classes/page.tsx`, `teachers/page.tsx`, `timetable/page.tsx`, `contact/page.tsx`
  - `components/public/PublicNav.tsx`, `PublicTimetableClient.tsx`, `ContactForm.tsx`
  - `app/api/public/contact/route.ts`
  - `lib/public-data.ts`, `lib/public-data.test.ts`, `lib/captcha.ts`, `lib/contact.test.ts`
  - `app/(owner)/owner/messages/page.tsx`, `app/(owner)/owner/messages/loading.tsx`, `app/api/owner/messages/route.ts`, `app/api/owner/messages/[id]/route.ts`
  - `app/(owner)/owner/more/public-site/page.tsx`, `app/api/owner/settings/public-site/route.ts`
  - `tests/unit/public-site-exclusion.test.ts`, `tests/e2e/public-site.test.ts`
- **Firebase-Specific Infra & Messaging (remove / replace):**
  - `lib/firebase.ts`, `lib/firebase-admin.ts`, `lib/firestore-metrics.ts`, `lib/fcm-client.ts`, `public/firebase-messaging-sw.js` *(replace SW with standard Web Push SW)*
  - `firestore.rules`, `firestore.indexes.json`, `firebase.json`, `storage.rules` *(replace with Supabase SQL migrations + RLS policies)*
  - `tests/rules/firestore.rules.test.ts`, `lib/security-rules.test.ts` *(replace with Supabase RLS cross-tenant isolation tests)*

---

## 2. Firestore Collection → Postgres Table Mapping

Every tenant table includes `college_id uuid NOT NULL REFERENCES colleges(id)` and composite foreign keys `(college_id, ...)` so cross-college references are impossible at the database level.

| Firestore Collection / Path | Key Fields & Query Patterns | Proposed Postgres Table |
| --- | --- | --- |
| *(New platform tenant)* | `id`, `name`, `slug`, `status` (`active`\|`suspended`), `timezone` (default `Asia/Colombo`), `logo_url`, `address`, `phone`, `email`, `opening_hours`, `created_at` | `colleges` |
| `users/{uid}` | Previously single-role user doc; now multi-college membership `(user_id, college_id, role)` (`super_admin` \| `owner` \| `teacher`), `active` | `memberships` (`super_admins` or `role = 'super_admin'` with nullable/platform scope) |
| `settings/academic` | `grades` JSONB, `subjects` JSONB, `active_year`, `updated_at` | `college_settings` (`college_id` PK) |
| `settings/college` | Merged into `colleges` profile columns (`name`, `logo_url`, `address`, `phone`, `email`, `opening_hours`) | `colleges` |
| `teachers/{teacherId}` | `id`, `college_id`, `user_id`, `name`, `email`, `phone`, `photo_url`, `bio`, `subjects[]`, `active`, `deleted`, `deleted_in_year`, `created_at`. Queried by `college_id` + `active`, `user_id` | `teachers` (UNIQUE `(college_id, user_id)`, FK `(college_id, id)`) |
| `students/{studentId}` & `finished/{id}` | `id`, `college_id`, `name`, `school`, `address`, `guardian_name`, `guardian_phone`, `student_phone`, `joined_at` (immutable trigger!), `admission_fee` JSONB, `active`, `deleted`, `deleted_in_year`, `graduated_year`. Queried by `college_id` + `active` + `name` | `students` (DB trigger prevents `joined_at` updates) |
| `years/{yearId}` | `college_id`, `year_id` (e.g. `'2027'`), `name`, `status` (`active`\|`archived`), `promoted_to_year`, `promoted_from_year`. PK `(college_id, year_id)` | `academic_years` |
| `years/{yearId}/roster/{studentId}` | `college_id`, `year_id`, `student_id`, `grade`, `status` (`enrolled`\|`finished`), `class_count`, `class_names[]`, `enrolled_subjects[]`. Queried cursor-paginated (50/page) by `college_id, year_id, grade, name ILIKE 'prefix%'` | `year_roster` (PK `(college_id, year_id, student_id)`) |
| `years/{yearId}/classes/{classId}` | `id`, `college_id`, `year_id`, `grade`, `subject`, `name`, `teacher_id`, `is_multi_teacher`, `color`, `current_terms` JSONB, `enrolled_student_count`, `active`. Queried by `college_id, year_id, teacher_id` | `classes` + `class_teachers` (for multi-teacher splits) |
| `years/{yearId}/classes/{id}/terms/{termId}` | `id`, `college_id`, `year_id`, `class_id`, `monthly_fee`, `teacher_share_per_student`, `owner_share`, `required_sessions_per_month`, `effective_from_month` | `class_terms` |
| `years/{yearId}/classes/{id}/enrolments/{studentId}` | `college_id`, `year_id`, `class_id`, `student_id`, `joined_month`, `enrolled_at`. Updated transactionally with `classes.enrolled_student_count` | `enrolments` (PK `(college_id, year_id, class_id, student_id)`) |
| `years/{yearId}/slots/{slotId}` & `timetableSlots` | `id`, `college_id`, `year_id`, `class_id`, `teacher_id`, `weekday`, `start_time`, `end_time`, `valid_from`, `valid_to`, `is_temporary`, `specific_date`. Queried by `college_id, year_id, teacher_id, weekday` | `timetable_slots` |
| `years/{yearId}/sessions/{sessionId}` | `id`, `college_id`, `year_id`, `slot_id`, `class_id`, `teacher_id`, `date`, `start_time`, `end_time`, `type`, `status`, `counts_for_month`, `marked_at`, `marked_by`, `locked`. Queried by `college_id, year_id, teacher_id, date` & cron `(status='scheduled', date BETWEEN ...)` | `sessions` |
| `years/{yearId}/requests` & `correctionRequests` | `id`, `college_id`, `year_id`, `session_id`, `teacher_id`, `requested_status`, `reason`, `status`, `resolved_by`, `resolved_at` | `correction_requests` |
| `years/{yearId}/fees/{feeId}` | `id`, `college_id`, `year_id`, `class_id`, `student_id`, `month`, `amount`, `teacher_share`, `paid_amount`, `status`, `payment_method`, `paid_at`, `receipt_no`, `payment_history` JSONB. Queried by `college_id, year_id, month, status, student_id, receipt_no` | `fees` (UNIQUE `(college_id, year_id, class_id, student_id, month)`) |
| `years/{yearId}/salaries/{salaryId}` | `id`, `college_id`, `year_id`, `teacher_id`, `class_id`, `month`, `student_count`, `held_sessions`, `required_sessions`, `amount`, `status`, `is_paid`, `invoice_no`, `paid_at` | `salaries` (UNIQUE `(college_id, year_id, teacher_id, class_id, month)`) |
| `years/{yearId}/invoices/{invoiceNo}` | `id`, `college_id`, `year_id`, `invoice_no`, `teacher_id`, `month`, `total_amount`, `class_summaries` JSONB, `deposit_date`, `payment_method` | `invoices` (UNIQUE `(college_id, year_id, invoice_no)`) |
| `years/{yearId}/counters/{id}` | `college_id`, `year_id`, `counter_key`, `last_number` (atomic `INSERT ... ON CONFLICT DO UPDATE SET last_number = last_number + 1 RETURNING last_number`) | `counters` (PK `(college_id, year_id, counter_key)`) |
| `years/{yearId}/auditLog/{logId}` | `id`, `college_id`, `year_id`, `who`, `role`, `action`, `entity`, `entity_id`, `before` JSONB, `after` JSONB, `metadata` JSONB, `created_at` | `audit_logs` |
| `notifications/{notifId}` | `id`, `college_id`, `user_id`, `title`, `body`, `link`, `read_at`, `created_at`. Queried by `user_id, college_id, read_at` | `notifications` |
| `fcmTokens/{token}` | Replaced by standard Web Push `PushSubscription` (`endpoint`, `p256dh`, `auth`) per `(user_id, college_id)` | `push_subscriptions` |
| `settings/publicSite`, `contact_messages`, `mail` | **Removed** (no public site, no contact form, no CAPTCHA) | *(Removed)* |

---

## 3. Pure Domain Logic to Keep & Re-Test Unchanged

- `lib/clash.ts` — `checkClash`, `doIntervalsOverlap` (teacher overlap, max 3 concurrent classes, same-grade warning)
- `lib/classes.ts` — `generateClassName`, `calculateOwnerShare`, `validateClassTerms`, `findEffectiveTermsForMonth`, Zod schemas
- `lib/class-colors.ts` — `CLASS_COLOR_PALETTE` (24 themes), `getClassColor`, `getAvailableClassColor`
- `lib/dates.ts` — `formatTimeDisplay`, `formatTimeRange`, `getMarkingWindowDetails`, `canCountForPreviousMonth`, `validateMakeupMonth` *(parameterize timezone with college default `Asia/Colombo`)*
- `lib/money.ts` — `formatLKR`, `parseLKR`, `calculateClassSalary`
- `lib/pagination.ts` — page number & smart ellipsis calculation
- `lib/students.ts` — `protectStudentJoinedAt`, `filterStudents`, subject abbreviations, Zod schemas
- `lib/teachers.ts` — teacher schemas & helpers
- `lib/timetable.ts` — `generateSessionsForSlot`, `slotToTimeInterval`, `sessionToTimeInterval`, `validateSlotDatesNotInPast`
- `lib/academic-year.ts` — `getNextGrade`, `isGraduatingGrade`, `validatePromotionEligibility`
- Pure calculation/formatting functions inside `lib/fees.ts`, `lib/salary.ts`, and `lib/reports.ts`

---

## 4. Migration Checklist (`supabase-multitenant`)

### Phase 1: Cleanup Public Site & Firebase
- [ ] Remove public site routes, components, `lib/public-data.ts`, `lib/captcha.ts`, contact form, `/owner/messages`, and `/owner/more/public-site`
- [ ] Remove `firebase`, `firebase-admin`, `@firebase/rules-unit-testing`, `firestore.*`, `storage.rules`, `firebase.json`, `public/firebase-messaging-sw.js`
- [ ] Install `@supabase/supabase-js`, `@supabase/ssr`, `web-push`, `@types/web-push`

### Phase 2: Postgres Schema, Composite FKs, Triggers & RLS
- [ ] Create SQL migrations for `colleges`, `memberships`, `college_settings`, `teachers`, `students` (with immutable `joined_at` trigger), `academic_years`, `year_roster`, `classes`, `class_teachers`, `class_terms`, `enrolments`, `timetable_slots`, `sessions`, `correction_requests`, `fees`, `salaries`, `invoices`, `counters`, `audit_logs`, `notifications`, `push_subscriptions`
- [ ] Add composite foreign keys including `college_id` on every child/reference table
- [ ] Enable RLS on every table with membership-checked policies (never trusting browser-sent `college_id`); suspend check blocks `owner`/`teacher` access when `colleges.status = 'suspended'`
- [ ] Add atomic Postgres RPCs for sequential `receipt_no` (`FEE-YYYY-NNNNN`) and `invoice_no` (`SAL-YYYY-MM-NNN`)

### Phase 3: Auth, Memberships & Active College Context
- [ ] Configure Supabase Auth (email/password only, no self-signup)
- [ ] Implement login → multi-membership college picker → httpOnly `tcm_college` cookie
- [ ] Build `requireAuthContext(request, allowedRoles)` helper that creates user-scoped Supabase client, re-checks `memberships` & `colleges.status !== 'suspended'` on EVERY request
- [ ] Build `/super-admin` portal & APIs (create colleges, create first owner, suspend/resume college, view aggregate counts only — zero access to students, fees, salaries, or timetables)

### Phase 4: Migrate API Routes & Background Jobs
- [ ] Port all owner & teacher API routes to user-scoped Supabase client + `college_id` filter on every query
- [ ] Port `lib/fee-sync.ts`, `lib/salary-recalc.ts`, `lib/reports.ts`, PDF generators, and `/api/cron/daily` (iterating active non-suspended colleges using each college's `timezone`)
- [ ] Replace FCM with `web-push` (VAPID) + standard `public/sw.js` push handler + `push_subscriptions` table
- [ ] Update Storage uploads (college logo, teacher photos) to Supabase Storage scoped under `{college_id}/...`

### Phase 5: Verification & Cross-Tenant Isolation Tests
- [ ] Re-run all preserved pure domain unit tests (`clash`, `salary`, `fees`, `dates`, `money`, `class-colors`, `pagination`, `reports`, `students`, `timetable`, `academic-year`)
- [ ] Add cross-tenant isolation tests for every feature (College A user attempting to read/write College B data is refused)
- [ ] Add `super_admin` privacy test (sees college counts only, never students/fees/salaries/timetables)
- [ ] Run `npx tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build`
