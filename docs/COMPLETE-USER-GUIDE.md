# BatchBook — Complete End-to-End User Guide

A step-by-step operational walkthrough from **signing in** as a College Owner, setting up your academic year, teachers, classes, students, and clash-free timetable, collecting student fees, through **Teacher class marking** and **paying a teacher's monthly salary** with PDF receipts and reports.

---

## Table of Contents
1. [Sign In to Your College Portal](#1-sign-in-to-your-college-portal)
2. [Owner Dashboard & First-Time Interactive Tour](#2-owner-dashboard--first-time-interactive-tour)
3. [Configure Grades & Subjects](#3-configure-grades--subjects)
4. [Add Teachers & Staff Logins](#4-add-teachers--staff-logins)
5. [Create Classes & Set Fee Terms](#5-create-classes--set-fee-terms)
6. [Register Students & Enrol in Classes](#6-register-students--enrol-in-classes)
7. [Build a Clash-Free Timetable](#7-build-a-clash-free-timetable)
8. [Collect Student Fees & Issue PDF Receipts](#8-collect-student-fees--issue-pdf-receipts)
9. [Teacher Portal: Today's Schedule & Class Marking](#9-teacher-portal-todays-schedule--class-marking)
10. [Pay Teacher Salary & Issue Consolidated Invoice](#10-pay-teacher-salary--issue-consolidated-invoice)
11. [Monthly Financial Reports & CSV Exports](#11-monthly-financial-reports--csv-exports)

---

## 1. Sign In to Your College Portal

Open your college's subdomain URL (for example, `https://apex-academy.yourdomain.com/login` or `http://apex-academy.localhost:3000/login` in local dev), or click **Staff Portal** on your college's public website.

- **Owner login** routes directly to `/owner`.
- **Teacher login** routes directly to `/teacher`.
- Users who belong to multiple colleges see `/choose-college` to pick their active college.

![College Portal Login](./screenshots/01-login.png)

---

## 2. Owner Dashboard & First-Time Interactive Tour

After signing in as an Owner, you land on `/owner` (**College Dashboard**):

- **Top Header:** Theme toggle, **`?` Help Guide** button, **Academic Year** selector (`2026`), **Notifications** bell, and **Owner** profile chip.
- **KPI Summary:** Active **Students**, **Classes**, **Teachers**, and pending **Attention** (correction requests).
- **Today's Classes & Needs Attention:** Shows today's recurring slots, unpaid student fees, and ready teacher payroll.

![Owner Dashboard](./screenshots/02-owner-dashboard.png)

On your first visit (while setup is incomplete), an **interactive spotlight tour** with animated directional arrows walks you through all 13 sections. You can replay it anytime from any page by clicking the **`?`** icon in the header.

![Interactive Spotlight Guide](./screenshots/03-owner-spotlight-guide.png)

---

## 3. Configure Grades & Subjects

Go to **Grades & Subjects** (`/owner/more/academic`) before creating classes:

1. Enable only the **Grades** your college teaches (e.g., Grade 10, Grade 11, Grade 12) and hide unused grades.
2. Add or toggle **Subjects** (e.g., Physics, Chemistry, Mathematics, English).

![Grades & Subjects Setup](./screenshots/04-grades-subjects.png)

---

## 4. Add Teachers & Staff Logins

Go to **Teachers** (`/owner/teachers`):

1. Click **Add Teacher** and enter their full name, email, phone, and assigned subjects.
2. Each teacher receives login credentials for `/teacher` to view today's schedule, mark classes held, and view their own salary invoices.
3. *(Optional)* If you as the Owner also teach classes, enable **Owner Teaching Mode** in **Profile & Settings** to unlock a **Teacher View** switcher in your header.

![Teachers Management](./screenshots/05-teachers.png)

---

## 5. Create Classes & Set Fee Terms

Go to **Classes** (`/owner/classes`):

1. Pair a **Grade + Subject + Teacher** (for example, `Grade 10 Physics` taught by `Mr. Kamal Fernando`).
2. Set the **Monthly Fee (LKR)** charged to students, the **Teacher Share (LKR)** earned per paid student, and the **Required Monthly Sessions** needed to unlock salary payout.
3. Click any class to manage its enrolled students and fee term history.

![Classes Management](./screenshots/06-classes.png)

---

## 6. Register Students & Enrol in Classes

Go to **Students** (`/owner/students`):

1. Add each student's name, school, guardian details, and admission fee status.
2. Enrol the student into one or more classes for the active academic year.
3. Your active student count is tracked against your subscription plan's student capacity.

![Students & Enrolments](./screenshots/07-students.png)

---

## 7. Build a Clash-Free Timetable

Go to **Timetable** (`/owner/timetable`):

1. Add recurring weekly time slots (weekday, start time, end time) for each class.
2. BatchBook automatically blocks **teacher double-bookings** and enforces your college's **room count** limit (configurable in **College Profile**).
3. Same-grade overlapping classes with different teachers are allowed with a non-blocking grade warning.

![Weekly Timetable](./screenshots/08-timetable.png)

---

## 8. Collect Student Fees & Issue PDF Receipts

Go to **Fees** (`/owner/fees`):

1. Select the month and filter by class or payment status (**Paid** / **Unpaid**).
2. Click **Mark Paid** (or **Split Collect** / **Batch Mark Paid** for multiple classes) and choose **Cash** or **Bank Transfer**.
3. Download or print the numbered **PDF Receipt** stamped with your college logo and details.
4. Every paid student fee automatically updates the **paid student count** for that class's teacher salary.

![Student Fee Collection](./screenshots/09-fees.png)

---

## 9. Teacher Portal: Today's Schedule & Class Marking

When a teacher signs in to `/teacher` (e.g., `kamal.apex@batchbook.test`):

1. **Today's Schedule** lists their classes for the day.
2. After teaching a session, the teacher marks it as **Held** (or **Missed** / **Not Completed**).
3. Teachers can also schedule extra **Makeup Classes** (subject to the same timetable clash rules) or submit a **Correction Request** to the owner if a past session needs adjustment.

![Teacher Today Schedule](./screenshots/12-teacher-today.png)

Teachers can also open **Salary** (`/teacher/salary`) to see their own held sessions (`held / required`), status (`On Hold`, `Ready`, or `Paid`), and download their own salary PDF invoices — without ever seeing other teachers' salaries or college fee totals.

![Teacher Salary Portal](./screenshots/13-teacher-salary.png)

---

## 10. Pay Teacher Salary & Issue Consolidated Invoice

Go to **Salary** (`/owner/salary`) as the Owner to review and pay teacher salaries:

1. **Automatic Calculation:** For each class in the selected month, BatchBook computes:
   - `Salary Amount = Paid Students × Teacher Share`
   - Status becomes **`Ready`** automatically once `Held Sessions >= Required Sessions` (otherwise it remains **`On Hold`** until enough classes are marked held).
2. **Pay a Teacher:** Select a teacher with **`Ready`** classes, click **Pay Salary**, confirm the payment method (**Cash** or **Bank Transfer**) and date, and submit.
3. **Consolidated PDF Invoice:** BatchBook marks those classes as **`Paid`** and generates a numbered salary invoice (`INV-...`) that both the Owner and Teacher can download as a PDF.

![Owner Teacher Salary & Payroll](./screenshots/10-owner-salary.png)

---

## 11. Monthly Financial Reports & CSV Exports

Go to **Reports** (`/owner/reports`):

1. View the complete monthly summary of **Collected Student Fees**, **Unpaid Balances**, **Teacher Payroll**, and **Net College Balance**.
2. Download the monthly **Financial & Salary PDF Report** (totals always match your Fee and Salary screens).
3. Export **Students**, **Classes**, **Enrolments**, **Fee Records**, and **Salary Records** for the active year to **CSV** anytime.

![Monthly Reports & CSV Exports](./screenshots/11-reports.png)
