# Tutorial College Manager

Mobile-first administration platform and public institutional website built with **Next.js (App Router)**, **Firebase Auth**, **Cloud Firestore**, and **Firebase Cloud Messaging (FCM)** for tutorial colleges in Sri Lanka.

---

## 1. Prerequisites

- **Node.js** `>= 22.0.0` and **npm**
- A **Firebase project** with:
  - **Authentication** → Sign-in method: **Email/Password** enabled
  - **Cloud Firestore** created (production mode)
  - **Cloud Storage** enabled
  - **Cloud Messaging (FCM)** enabled (for web push notifications)
- A **Google reCAPTCHA v2** key pair (for the public `/contact` form)
- A **Vercel** account (for hosting + scheduled daily cron)

---

## 2. Environment Variables (`.env.local` & Vercel Production)

Create `.env.local` in the project root (copied from `.env.example`) for local development, and add **every variable below** in **Vercel → Project → Settings → Environment Variables** (select **Production**, and **Preview** if needed).

### Full `.env.local` Template
```env
# --- 1. Firebase Client SDK (Public Web Config) ---
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=

# --- 2. Firebase Web Push (FCM VAPID Key) ---
NEXT_PUBLIC_FIREBASE_VAPID_KEY=

# --- 3. Regional & System Defaults ---
NEXT_PUBLIC_DEFAULT_CURRENCY=LKR
NEXT_PUBLIC_TIMEZONE=Asia/Colombo

# --- 4. Firebase Admin SDK (Server-Side Routes & Scripts) ---
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

# --- 5. Daily Cron Security ---
CRON_SECRET=

# --- 6. Google reCAPTCHA v2 (Public Contact Form) ---
NEXT_PUBLIC_RECAPTCHA_SITE_KEY=
RECAPTCHA_SECRET_KEY=

# --- 7. Owner Account ---
OWNER_EMAIL=
```

### Step-by-Step: How to Get Each Environment Variable

#### A. Firebase Client SDK (`NEXT_PUBLIC_FIREBASE_*`)
1. Open **[Firebase Console](https://console.firebase.google.com/)** → select your project.
2. Click the **Gear icon** (top-left) → **Project settings** → **General** tab.
3. Scroll to **Your apps**. If no Web app exists, click **`</>` (Web)**, register a nickname (e.g. `tutorial-college-web`), and click **Register app**.
4. In the `firebaseConfig` snippet, copy each field:
   - `apiKey` → `NEXT_PUBLIC_FIREBASE_API_KEY`
   - `authDomain` → `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `projectId` → `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
   - `storageBucket` → `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
   - `messagingSenderId` → `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `appId` → `NEXT_PUBLIC_FIREBASE_APP_ID`
   - `measurementId` → `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` *(optional if Analytics is disabled)*

#### B. Firebase Web Push VAPID Key (`NEXT_PUBLIC_FIREBASE_VAPID_KEY`)
1. In **Firebase Console → Project settings**, open the **Cloud Messaging** tab.
2. Scroll down to **Web configuration** → **Web Push certificates**.
3. Click **Generate key pair** (if none exists yet).
4. Copy the **Key pair** public string → `NEXT_PUBLIC_FIREBASE_VAPID_KEY`.

#### C. Firebase Admin SDK (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`)
1. In **Firebase Console → Project settings**, open the **Service accounts** tab.
2. Under **Firebase Admin SDK**, click **Generate new private key** → **Generate key** (downloads a `.json` file — **never commit this file to Git**).
3. Open the downloaded JSON file and copy:
   - `project_id` → `FIREBASE_PROJECT_ID`
   - `client_email` → `FIREBASE_CLIENT_EMAIL`
   - `private_key` → `FIREBASE_PRIVATE_KEY`
     - **Important**: Keep it wrapped in double quotes with literal `\n` line breaks, e.g. `"-----BEGIN PRIVATE KEY-----\nMIIEv...\n-----END PRIVATE KEY-----\n"`.

#### D. Daily Cron Secret (`CRON_SECRET`)
This is a secret you generate yourself so only Vercel Cron (or an authorized curl request) can trigger `/api/cron/daily`:
1. Run in your terminal:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. Copy the output string → `CRON_SECRET` in both `.env.local` and **Vercel Production Environment Variables**.
3. Vercel automatically sends `Authorization: Bearer <CRON_SECRET>` when invoking `/api/cron/daily`.

#### E. Google reCAPTCHA v2 (`NEXT_PUBLIC_RECAPTCHA_SITE_KEY` & `RECAPTCHA_SECRET_KEY`)
1. Open **[Google reCAPTCHA Admin Console](https://www.google.com/recaptcha/admin/create)**.
2. Enter a **Label** (e.g. `Tutorial College Contact Form`).
3. Under **reCAPTCHA type**, select **Challenge (v2)** → **"I'm not a robot" Checkbox**.
4. Under **Domains**, add:
   - Your production domain (e.g. `your-app.vercel.app` and/or your custom domain)
   - `localhost` (for local development)
5. Accept terms and click **Submit**.
6. Copy:
   - **Site Key** → `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`
   - **Secret Key** → `RECAPTCHA_SECRET_KEY`

#### F. Regional & Owner Defaults
- `NEXT_PUBLIC_DEFAULT_CURRENCY=LKR`
- `NEXT_PUBLIC_TIMEZONE=Asia/Colombo`
- `OWNER_EMAIL` → Email address of the college owner account.

---

## 3. First-Time Project Setup & Startup

### Step 1: Install Dependencies
```bash
git clone <your-repo-url>
cd tutorial-college-manager
npm install
```

### Step 2: Configure `.env.local`
Create `.env.local` using the template and steps in Section 2 above.

### Step 3: Deploy Firebase Rules & Indexes
Authenticate Firebase CLI and deploy Firestore rules, composite indexes, and Storage rules:
```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore,storage
```

### Step 4: Authorize Domains in Firebase Auth
In **Firebase Console → Authentication → Settings → Authorized domains**, make sure `localhost` and your Vercel/custom production domain are listed.

### Step 5: Create the Owner Account
```bash
npm run create-owner
```
This provisions the owner account in Firebase Auth with the `owner` custom claim and user record.

### Step 6: Start the App Locally
```bash
npm run dev
```
- Public website: `http://localhost:3000/`
- Staff / Owner / Teacher login: `http://localhost:3000/login`

---

## 4. Day-to-Day Operations

### Adding Teachers
1. Sign in as the **Owner** at `/login`.
2. Go to **Teachers → Add Teacher**.
3. Enter the teacher's name, email, phone, and subjects, then save.
4. Share the generated setup link / temporary credentials with the teacher so they can sign in at `/login` and access `/teacher`.

### Starting a New Academic Year
1. Sign in as the **Owner** and go to **More → Academic Year** (`/owner/more/next-year`).
2. Create the next sequential academic year (e.g. `2027` → `2028`) and optionally promote students (advances Grades 6–12 by one tier and moves Grade 13 to Finished; cannot be run twice for the same year).
3. Switch between years anytime using the year selector in the top bar.

---

## 5. Daily Cron Job & Failure Recovery

`vercel.json` schedules `/api/cron/daily` daily at `30 14 * * *` (20:00 `Asia/Colombo`):
- Locks expired unmarked sessions older than the 3-day marking window.
- Sends unmarked-session reminders to teachers.
- On the **1st of each month**, generates next month's fee records across all active classes.

### If the Daily Cron Fails
1. Check **Vercel → Logs** for `/api/cron/daily` (`500` means `CRON_SECRET` is missing; `401` means the Bearer header didn't match).
2. Confirm `CRON_SECRET` is set in **Vercel → Project → Settings → Environment Variables** (Production).
3. Re-run manually with your `CRON_SECRET`:
   ```bash
   curl -X POST "https://<your-production-domain>/api/cron/daily" \
     -H "Authorization: Bearer <YOUR_CRON_SECRET>"
   ```
4. If monthly fee records were missed, open **Owner → Fees** and click **Sync / Refresh** (or **Owner → Salary → Refresh**) to generate missing records on demand.

---

## 6. Firestore Backups

### Manual Firestore Export
Ensure the Google Cloud CLI (`gcloud`) is authenticated to your Firebase/GCP project and export to a Cloud Storage bucket:
```bash
gcloud config set project <FIREBASE_PROJECT_ID>
gcloud firestore export gs://<YOUR_BACKUP_BUCKET>/firestore-backups/$(date +%Y-%m-%d)
```

### Scheduled Backups
If your GCP project is on the Blaze plan, configure a scheduled backup with `gcloud firestore backups schedules create` or Cloud Scheduler to export automatically.

---

## 7. Verification Commands
```bash
npx tsc --noEmit
npm run lint
npm run test:unit
npm run test:integration
npm run test:rules
npm run build
```

> **Note on `npm run test:rules` (Firestore Emulator):**  
> Running the Firestore security rules test suite (`@firebase/rules-unit-testing`) requires **Java (JDK 11+)** installed and available in `PATH`, plus **`firebase-tools`** (`npx firebase-tools`).
