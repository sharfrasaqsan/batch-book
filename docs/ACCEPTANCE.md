# Owner Acceptance Test Script (Phone & PC)

Follow these steps in order on both a **mobile phone** (Safari / Chrome) and a **PC** browser to verify your college is ready for daily operations.

| # | Step | What to Do | Expected Result |
| --- | --- | --- | --- |
| 1 | **Sign In** | Open your app URL and sign in with your Owner email and password. (If first time, use the password-setup email link first.) | You land on the **Owner Dashboard** (`/owner`) showing your college name in the header. |
| 2 | **Create Academic Year** | When prompted (or click **Year** in the top bar), enter the current year (e.g. `2026`) and click **Create**. | The year `2026` is created and selected in the top bar. |
| 3 | **Add a Teacher & Students** | Go to **More → Teachers & Faculty** and add 1 teacher. Then go to **More → Student Directory** and add 2 students (with guardian phone numbers). | Teacher receives an invite email and appears as `Active`. Both students appear in the directory under `2026`. |
| 4 | **Create Class & Enrol Students** | Go to **Classes**, create a class (e.g. Grade 10 Maths, assigned to your teacher, monthly fee LKR 2,500), open it, and enrol both students. | Class appears with 2 enrolled students and active term fees configured. |
| 5 | **Timetable & Clash Refusal** | Go to **Timetable**, add a weekly slot (e.g. Monday 4:00 PM – 5:30 PM) for that class. Try adding a second slot for the **same teacher or class** overlapping Monday 4:30 PM – 6:00 PM. | First slot saves and generates upcoming sessions. Second overlapping slot is **refused** with a clear clash error message. |
| 6 | **Teacher Marks a Session** | Sign in as the Teacher (on phone or incognito PC), open **Today / Timetable**, tap today's session, mark attendance, and save. | Session status changes to **Completed** with attendance counts saved. |
| 7 | **Owner Records a Fee** | Sign back in as Owner, go to **Fees**, select a student's unpaid month, choose **Cash** or **Bank**, and record the payment. | Fee status changes to **Paid**, a receipt number is issued, and the **Receipt PDF** downloads cleanly. |
| 8 | **Salary Ready & Invoice PDF** | Go to **Salary**, verify the teacher's completed session is counted toward their monthly payout, click **Pay**, and download the **Invoice PDF**. | Payout is recorded and the PDF downloads showing the college name, teacher, session breakdown, and total LKR. |
| 9 | **Reports** | Go to **More → Reports & Financials**, select the current month, and export the **PDF Report**. | Collected fees, pending fees, and teacher salary totals match the Fees and Salary screens. |
| 10 | **Subscription Page** | Go to **More → Subscription & Billing**. Review plan, status chip (`Trial` / `Active` / `Grace`), bank transfer details, and tap **I Have Paid** with a test note/reference. | Subscription details and bank instructions display clearly; **I Have Paid** notifies the platform admin without errors. |
