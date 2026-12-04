# Tutorial College Manager

Mobile-first administration platform and public institutional website built with **Next.js (App Router)**, **Firebase Auth**, **Cloud Firestore**, and **Firebase Cloud Messaging (FCM)** for tutorial colleges in Sri Lanka.

---

## 1. Local Setup

### Prerequisites
- **Node.js** `>= 22.0.0`
- A **Firebase project** with **Authentication** (Email/Password enabled), **Cloud Firestore**, **Cloud Storage**, and **Cloud Messaging (FCM)** enabled.
- A **Google reCAPTCHA v2** ("I'm not a robot") key pair for the public contact form.

### Environment Variables
Copy `.env.example` to `.env.local` (for local development) and set all variables in **Vercel → Project Settings → Environment Variables** for Production:

| Variable | Where to find / generate it |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_*` (`API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`, `STORAGE_BUCKET`, `MESSAGING_SENDER_ID`, `APP_ID`, `MEASUREMENT_ID`) | **Firebase Console → Project Settings → General → Your apps → Web app** (`firebaseConfig`). |
| `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | **Firebase Console → Project Settings → Cloud Messaging → Web configuration → Web Push certificates** (click **Generate key pair** if none exists, then copy the Public Key). |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | **Firebase Console → Project Settings → Service accounts → Generate new private key**. Keep `\n` escapes in `FIREBASE_PRIVATE_KEY`. |
| `CRON_SECRET` | **You generate this yourself** (a strong random string, e.g. `openssl rand -hex 32` or `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`). Set the exact same value in Vercel Environment Variables (`CRON_SECRET`); Vercel automatically sends `Authorization: Bearer <CRON_SECRET>` when invoking `/api/cron/daily`. |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` & `RECAPTCHA_SECRET_KEY` | **Google reCAPTCHA Admin Console** (`https://www.google.com/recaptcha/admin/create`) → choose **reCAPTCHA v2 ("I'm not a robot" Checkbox)** → add your production domain + `localhost` → copy **Site Key** (`NEXT_PUBLIC_RECAPTCHA_SITE_KEY`) and **Secret Key** (`RECAPTCHA_SECRET_KEY`). |
| `NEXT_PUBLIC_DEFAULT_CURRENCY` / `NEXT_PUBLIC_TIMEZONE` | Set to `LKR` and `Asia/Colombo`. |
| `OWNER_EMAIL` | Primary owner login email address. |

### Install & Run
```bash
npm install
npm run dev
```

Deploy Firestore & Storage security rules and composite indexes:
```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore,storage
```

---

## 2. Creating the Owner Account

Run the owner provisioning script after configuring `.env.local` with Firebase Admin credentials:
```bash
npm run create-owner
```
This creates (or updates) the owner account in Firebase Auth with the `owner` custom claim and corresponding user profile so they can sign in at `/login` and access `/owner`.

---

## 3. Adding Teachers

1. Sign in as the **Owner** at `/login`.
2. Go to **Teachers → Add Teacher**.
3. Enter the teacher's name, email, phone, and subjects, then save.
4. Share the generated **setup link / temporary credentials** with the teacher so they can sign in at `/login` and access `/teacher`.

---

## 4. Starting a New Academic Year

1. Sign in as the **Owner** and go to **More → Academic Year** (`/owner/more/next-year`).
2. Create the next sequential academic year (e.g. `2027` → `2028`) and optionally run student grade promotion (automatically advances Grades 6–12 by one tier and moves Grade 13 to the Finished list; cannot be run twice for the same year).
3. Switch between years anytime using the year selector in the top bar.

---

## 5. Daily Cron Job & Recovery

`vercel.json` schedules `/api/cron/daily` daily at `30 14 * * *` (20:00 `Asia/Colombo`):
- Locks expired unmarked sessions older than the 3-day marking window.
- Sends unmarked-session reminders to teachers.
- On the **1st of each month**, generates monthly fee records for the next month across all active classes.

### What to do if the daily cron fails
1. Check **Vercel → Logs** for `/api/cron/daily` to inspect the error (e.g., missing `CRON_SECRET` returns `500`; invalid header returns `401`).
2. Verify `CRON_SECRET` is set in **Vercel → Project Settings → Environment Variables** for Production.
3. Re-run the cron manually from your terminal using your production URL and `CRON_SECRET`:
   ```bash
   curl -X POST "https://<your-production-domain>/api/cron/daily" \
     -H "Authorization: Bearer <YOUR_CRON_SECRET>"
   ```
4. If fee records for a month were missed, open **Owner → Fees** and click **Sync / Refresh** (or open **Owner → Salary** and click **Refresh**) to generate missing month records on demand.

---

## 6. Firestore Backups

### Manual Firestore Export
Ensure the Google Cloud CLI (`gcloud`) is authenticated to your Firebase/GCP project and export to a Cloud Storage bucket:
```bash
gcloud config set project <FIREBASE_PROJECT_ID>
gcloud firestore export gs://<YOUR_BACKUP_BUCKET>/firestore-backups/$(date +%Y-%m-%d)
```

### Scheduled Backups
If your GCP project is on the Blaze plan, configure a scheduled Cloud Scheduler / `gcloud firestore backups schedules create` job to run daily or weekly exports automatically.

---

## 7. Verification Commands
```bash
npx tsc --noEmit
npm run lint
npm run test:unit
npm run test:integration
npm run build
```
