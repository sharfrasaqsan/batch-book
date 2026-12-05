# Marketing Claims Verification

Every feature and security claim on the public marketing site (`/`) is backed by code and tests in this repository:

| Claim | Proof in Codebase / Tests |
| --- | --- |
| Academic years with automatic grade promotion | `supabase/migrations/20261204000003_rpc_functions.sql` (`start_next_year`), `app/api/owner/years/start-next-year/route.ts`, `app/(owner)/owner/more/next-year/page.tsx` |
| Timetable with teacher and room-capacity clash checks | `lib/timetable.ts`, `supabase/migrations/20261204000003_rpc_functions.sql` (`check_schedule_clash`, `create_slot`), `tests/rules/supabase-rpc.test.ts` |
| Teacher logins with own timetable and make-up classes | `app/(teacher)/teacher/timetable/page.tsx`, `app/api/teacher/sessions/makeup/route.ts`, `tests/rules/step-i-timetable-teacher.test.ts` |
| Session marking with 3-day window & correction requests | `lib/cron-daily.ts` (locks sessions older than 3 days), `app/api/teacher/sessions/[id]/mark/route.ts`, `app/api/teacher/sessions/[id]/correction-request/route.ts` |
| Monthly student fees (cash and bank) and admission fees | `app/api/owner/fees/route.ts`, `app/api/owner/fees/collect-split/route.ts`, `app/api/owner/fees/admission/route.ts`, `app/api/owner/fees/receipt/[receiptNo]/pdf/route.tsx` |
| Teacher salary per class per month with PDF invoice | `app/api/owner/salaries/route.ts`, `app/api/owner/salaries/pay/route.ts`, `app/api/salaries/invoice/[invoiceNo]/pdf/route.tsx`, `tests/rules/step-j-fees-salaries-reports.test.ts` |
| Monthly PDF reports | `app/api/owner/reports/data/route.ts`, `app/api/owner/reports/pdf/route.tsx` |
| Push and in-app notifications | `lib/db/notifications.ts`, `public/sw.js`, `app/api/notifications/subscribe/route.ts`, `tests/rules/step-k-push-cron.test.ts` |
| Each college is isolated from the others | `supabase/migrations/20261204000002_rls_policies.sql` (`is_member`, `is_owner`), `tests/rules/supabase-rls.test.ts`, `tests/rules/step-m-isolation-audit.test.ts` |
| Teachers never see fees | `tests/rules/supabase-rls.test.ts` (asserts zero teacher policy on `fee_records`), `tests/rules/step-j-fees-salaries-reports.test.ts` |
| Platform operator cannot read student, fee, salary, or timetable data | `tests/rules/supabase-rls.test.ts`, `tests/rules/platform-admin.test.ts` |
| Role-based access & HTTPS | `lib/auth.ts` (`requireCollegeRole`, `requireSuperAdmin`), `next.config.ts` (`Strict-Transport-Security`), `tests/rules/step-t-go-live-audit.test.ts` |
| Subscription grace period & lock without deleting data | `supabase/migrations/20261204000006_college_subscriptions.sql` (`college_access_state`), `tests/rules/step-s-subscriptions.test.ts` |
