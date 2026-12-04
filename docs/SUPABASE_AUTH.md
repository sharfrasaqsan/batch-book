# Supabase Auth & Rate Limit Configuration

## Architecture
- Authentication uses `@supabase/ssr` with HTTP-only session cookies and a dedicated HTTP-only `tcm_college` cookie for the active college.
- Every server page and API route calls `getSessionUser()`, `requireSuperAdmin()`, or `requireCollegeRole(roles)` from `lib/auth.ts`, which re-verifies `memberships.active = true` and `colleges.status = 'active'` on **every request**.
- Self-signup is disabled. Only `super_admin` creates colleges and initial owners; college owners create teachers.

## Recommended Supabase Auth Settings
Configure these in **Supabase Dashboard → Authentication → Settings / Rate Limits**:

1. **Disable Public Signups**:
   - **Enable email signup**: `OFF` (users are provisioned via `supabase.auth.admin.createUser` using the service role key).
2. **Email / Password Policy**:
   - **Minimum password length**: `8` (or `10` for production).
   - **Confirm email**: `ON` (admin-provisioned users are created with `email_confirm: true`).
3. **Auth Rate Limits** (Authentication → Rate Limits):
   - **Rate limit for sign-ins / token refreshes**: `30` requests per `5 minutes` per IP.
   - **Rate limit for password reset / recovery emails (`email_sent`)**: `4` emails per `hour` per user/IP (or configure custom SMTP with Resend/Postmark so the default 2/hour built-in limit does not block teacher onboarding).
   - **Rate limit for OTP / magic link verification**: `10` requests per `5 minutes`.
4. **Redirect URLs** (Authentication → URL Configuration):
   - **Site URL**: `https://tutorial-college-manager.vercel.app/`
   - **Additional Redirect URLs**: `https://tutorial-college-manager.vercel.app/reset-password`, `https://tutorial-college-manager.vercel.app/reset-password`
