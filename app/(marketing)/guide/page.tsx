import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getSiteConfig } from "@/content/site";
import { RevealOnScroll } from "@/components/marketing/RevealOnScroll";
import { ScreenshotGallery, type ScreenshotItem } from "@/components/marketing/ScreenshotLightbox";
import { ArrowRight, CheckCircle2, Download } from "lucide-react";

export const dynamic = "force-static";

const siteConfig = getSiteConfig();

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  title: `Setup & User Guide | ${siteConfig.productName}`,
  description:
    "Detailed visual guide with real screenshots for tutorial college owners: login, academic setup, teachers, classes, students, clash-free timetables, fee receipts, teacher marking, salary payout, and reports.",
  alternates: { canonical: "/guide" },
};

interface GuideSection {
  id: string;
  badge: string;
  title: string;
  summary: string;
  steps: string[];
  screenshots: ScreenshotItem[];
}

const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: "login-dashboard",
    badge: "Part 01",
    title: "Sign In & Owner Dashboard Overview",
    summary:
      "Log in via your college's dedicated subdomain or Staff Portal. New accounts open directly into an interactive 13-step spotlight tour on the Owner Dashboard.",
    steps: [
      "Subscribe on /pricing (Monthly, Yearly, or One-time where offered) and upload your bank transfer slip — or start with a 14-day free trial.",
      "Open your college login page (e.g. yourcollege.batchbook.lk/login). Owners route to /owner and Teachers route to /teacher.",
      "Review active Students, Classes, Teachers, Today's Classes, and Needs Attention alerts from the /owner dashboard.",
      "Click the ? Help button in the top header anytime to replay the interactive spotlight tour.",
    ],
    screenshots: [
      {
        title: "College Portal Login",
        caption: "Dedicated college-branded login page for Owners and Teachers.",
        src: "/images/guide/screens/01-login.png",
        alt: "BatchBook college login screen",
      },
      {
        title: "Owner Dashboard & Spotlight Tour",
        caption: "Live KPIs plus an interactive walkthrough triggered on first visit or via ?.",
        src: "/images/guide/screens/03-owner-spotlight-guide.png",
        alt: "BatchBook Owner Dashboard with interactive spotlight tour",
      },
    ],
  },
  {
    id: "academic-teachers",
    badge: "Part 02",
    title: "Academic Year, Grades, Subjects & Teachers",
    summary:
      "Configure your active Academic Year, enable only the Grades and Subjects your college offers, and invite your instructors with their own logins.",
    steps: [
      "Confirm or create your active Academic Year (e.g., 2026) from the Year selector in the top header.",
      "Under /owner/more/academic, enable your Grades (Grade 1–13) and add Subjects like Physics, Chemistry, or Mathematics.",
      "Under /owner/teachers, add each teacher with their email and subjects — they receive their own /teacher portal access.",
      "If you as the Owner also teach classes, turn on Owner Teaching Mode in Profile & Settings to switch between Owner and Teacher views.",
    ],
    screenshots: [
      {
        title: "Grades & Subjects Setup",
        caption: "Toggle grades and manage subjects taught in your college.",
        src: "/images/guide/screens/04-grades-subjects.png",
        alt: "Grades and Subjects setup screen",
      },
      {
        title: "Teachers & Staff Logins",
        caption: "Manage teachers, assigned subjects, and active status.",
        src: "/images/guide/screens/05-teachers.png",
        alt: "Teachers management screen with personal data blurred",
      },
    ],
  },
  {
    id: "classes-students",
    badge: "Part 03",
    title: "Classes, Fee Terms & Student Enrolments",
    summary:
      "Create Classes with clear monthly fee and teacher payout rules, register Students once, and enrol them into one or more subjects.",
    steps: [
      "Under /owner/classes, pair a Grade + Subject + Teacher and set Monthly Fee (LKR), Teacher Share per student, and Required Monthly Sessions.",
      "Under /owner/students, add student and guardian contact details plus one-time admission fee status.",
      "Enrol students into their classes — active student capacity is tracked automatically against your plan limit.",
      "Print or download per-student fee slips anytime from a student's profile.",
    ],
    screenshots: [
      {
        title: "Classes & Fee Terms",
        caption: "Each class defines monthly student fees, teacher share, and required sessions.",
        src: "/images/guide/screens/06-classes.png",
        alt: "Classes list and fee terms screen",
      },
      {
        title: "Students & Enrolments",
        caption: "Register students once and enrol them into multiple classes.",
        src: "/images/guide/screens/07-students.png",
        alt: "Students directory screen with personal data blurred",
      },
    ],
  },
  {
    id: "timetable",
    badge: "Part 04",
    title: "Clash-Free Weekly Timetable",
    summary:
      "Build your recurring weekly schedule with built-in database conflict locks so teachers and classrooms are never double-booked.",
    steps: [
      "Open /owner/timetable and add weekly recurring slots (weekday, start time, end time) for each class.",
      "BatchBook automatically blocks overlapping slots for the same teacher or same class.",
      "Your configured classroom limit (1–20 rooms, set in College Profile) is enforced in real time.",
      "Same-grade classes with different teachers are allowed with a non-blocking grade overlap warning.",
    ],
    screenshots: [
      {
        title: "Weekly Timetable Grid",
        caption: "Color-coded weekday schedule with automatic teacher and room clash prevention.",
        src: "/images/guide/screens/08-timetable.png",
        alt: "BatchBook weekly timetable view",
      },
    ],
  },
  {
    id: "fees-receipts",
    badge: "Part 05",
    title: "Monthly Student Fees & Branded PDF Receipts",
    summary:
      "Collect tuition fees via Cash or Bank Transfer in seconds, issue numbered A4 PDF receipts, and feed paid counts straight into teacher payroll.",
    steps: [
      "Open /owner/fees and filter by month, class, or Paid / Unpaid status.",
      "Use Mark Paid, Split Collect, or Batch Mark Paid to settle one or multiple classes in a single transaction.",
      "Download or print sequential LKR PDF receipts stamped with your college logo and address.",
      "Every collected fee automatically updates the Paid Students count for that class's teacher salary.",
    ],
    screenshots: [
      {
        title: "Student Fee Collection",
        caption: "Track paid and unpaid monthly tuition fees and issue PDF receipts.",
        src: "/images/guide/screens/09-fees.png",
        alt: "Owner fee collection ledger screen",
      },
    ],
  },
  {
    id: "teacher-marking",
    badge: "Part 06",
    title: "Teacher Portal: Today's Schedule & Class Marking",
    summary:
      "Teachers log in to /teacher to view their daily schedule, mark held sessions within the 3-day window, and check their own salary status.",
    steps: [
      "Teachers open /teacher to see Today's Schedule and mark sessions as Held, Missed, or Not Completed.",
      "Teachers can schedule extra Makeup Classes (with the same clash checks) or request date/status corrections from the owner.",
      "Under /teacher/salary, teachers view their held vs required sessions and download their own salary invoices.",
      "Strict role isolation ensures teachers never see other teachers' pay or total college fee collections.",
    ],
    screenshots: [
      {
        title: "Teacher Today's Schedule",
        caption: "Daily class view where teachers mark sessions Held or Missed.",
        src: "/images/guide/screens/12-teacher-today.png",
        alt: "Teacher Today's Schedule screen",
      },
      {
        title: "Teacher Salary View",
        caption: "Teachers see their own held sessions and downloadable salary invoices.",
        src: "/images/guide/screens/13-teacher-salary.png",
        alt: "Teacher salary screen",
      },
    ],
  },
  {
    id: "salary-payout",
    badge: "Part 07",
    title: "Calculate & Pay Teacher Salaries",
    summary:
      "Teacher earnings calculate automatically from paid students and verified held sessions — pay teachers in one click with consolidated PDF invoices.",
    steps: [
      "Open /owner/salary for the target month. BatchBook computes Paid Students × Teacher Share per class.",
      "Once Held Sessions reach Required Sessions, a class switches from On Hold to Ready automatically.",
      "Select a teacher's Ready classes, click Pay Salary, choose Cash or Bank Transfer, and confirm.",
      "Download the consolidated A4 salary invoice PDF (INV-...) for your records and the teacher's portal.",
    ],
    screenshots: [
      {
        title: "Owner Teacher Payroll & Payout",
        caption: "Review On Hold, Ready, and Paid classes and issue consolidated salary invoices.",
        src: "/images/guide/screens/10-owner-salary.png",
        alt: "Owner salary management and payout screen",
      },
    ],
  },
  {
    id: "reports-renewals",
    badge: "Part 08",
    title: "Monthly Financial Reports, CSV Exports & Renewals",
    summary:
      "Audit monthly income, unpaid balances, and teacher payroll, export CSV spreadsheets anytime, and manage your subscription cleanly.",
    steps: [
      "Open /owner/reports to view monthly collected fees, unpaid balances, teacher payroll, and net balance.",
      "Download monthly Financial & Salary PDF statements whose totals match your Fee and Salary screens.",
      "Export Students, Classes, Enrolments, Fee Records, and Salary Records to CSV for any academic year.",
      "Manage your plan, bank transfer instructions, and platform PDF receipts under /owner/more/subscription.",
    ],
    screenshots: [
      {
        title: "Monthly Reports & CSV Export",
        caption: "Financial summaries, PDF statements, and full CSV data exports.",
        src: "/images/guide/screens/11-reports.png",
        alt: "Monthly financial reports and CSV export screen",
      },
    ],
  },
];

export default function GuidePage() {
  return (
    <>
      <section className="border-b border-border bg-background bg-editorial-grid">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
            Complete Visual Guide
          </div>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-text-main">
            How to run your college step by step
          </h1>
          <p className="mt-3 text-base text-text-muted max-w-2xl">
            Every workflow from first login and timetable setup to student fee receipts, teacher class marking, salary payout, and monthly PDF reports. Click any screenshot to inspect it full-size.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <a
              href="/docs/BatchBook-Complete-User-Guide.pdf"
              target="_blank"
              rel="noopener noreferrer"
              download="BatchBook-Complete-User-Guide.pdf"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[6px] bg-primary text-on-primary text-xs font-semibold hover:bg-primary-hover transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download Complete PDF Guide
            </a>
            {GUIDE_SECTIONS.map((sec) => (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                className="px-3 py-1.5 rounded-[6px] border border-border bg-surface text-xs font-medium text-text-main hover:border-primary hover:text-primary"
              >
                {sec.badge}: {sec.title.split("&")[0].trim()}
              </a>
            ))}
          </div>
        </div>
      </section>

      {GUIDE_SECTIONS.map((sec, idx) => (
        <section
          key={sec.id}
          id={sec.id}
          className={`border-b border-border ${idx % 2 === 0 ? "bg-surface" : "bg-background"}`}
        >
          <RevealOnScroll className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className={`lg:col-span-5 space-y-4 ${idx % 2 === 1 ? "lg:order-2" : ""}`}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                {sec.badge}
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-text-main">
                {sec.title}
              </h2>
              <p className="text-sm text-text-muted leading-relaxed">{sec.summary}</p>
              <ul className="space-y-2.5 pt-1">
                {sec.steps.map((step) => (
                  <li key={step} className="flex items-start gap-2.5 text-xs sm:text-sm text-text-main">
                    <CheckCircle2
                      className="w-4 h-4 text-primary shrink-0 mt-0.5"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className={`lg:col-span-7 ${idx % 2 === 1 ? "lg:order-1" : ""}`}>
              <ScreenshotGallery
                items={sec.screenshots}
                columns={sec.screenshots.length > 1 ? 2 : 1}
              />
            </div>
          </RevealOnScroll>
        </section>
      ))}

      <section className="bg-primary text-on-primary">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold">Need help getting started?</h2>
            <p className="text-xs sm:text-sm text-primary-soft mt-1">
              Book a guided 15-minute walkthrough or download the complete PDF handbook.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/pricing"
              className="min-h-[44px] px-5 py-2.5 inline-flex items-center gap-1.5 rounded-[6px] bg-surface text-primary text-xs sm:text-sm font-semibold hover:bg-background"
            >
              View Plans
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </Link>
            <Link
              href="/contact"
              className="min-h-[44px] px-4 py-2.5 inline-flex items-center rounded-[6px] border border-surface/40 text-surface text-xs sm:text-sm font-medium hover:bg-primary-hover"
            >
              Contact Us
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
