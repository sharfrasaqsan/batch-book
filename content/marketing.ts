export const MARKETING_COPY = {
  hero: {
    headline: "Run your tutorial college without the spreadsheets.",
    subheadline:
      "Timetables that cannot clash, fees you can track, teacher salaries worked out for you.",
    primaryCta: "Book a demo",
    secondaryCta: "Log in",
  },
  problems: {
    heading: "Built for the three headaches every tutorial college faces",
    items: [
      {
        title: "Clashing classes",
        detail:
          "Double-booked teachers or overlapping hall times caught before a slot is saved.",
      },
      {
        title: "Working out what each teacher is owed",
        detail:
          "Monthly payouts calculated from actual marked sessions, not guesswork.",
      },
      {
        title: "Chasing unpaid fees",
        detail:
          "Clear monthly and admission fee ledgers with instant receipt numbers.",
      },
    ],
  },
  features: {
    heading: "What you get",
    subheading: "Every tool needed to run daily operations for owners and teachers.",
    items: [
      {
        title: "Academic years with automatic grade promotion",
        example:
          "Start a new academic year and promote active students from Grade 10 to Grade 11 in one step while archiving finished batches.",
      },
      {
        title: "Timetable with teacher and room-capacity clash checks",
        example:
          "Trying to schedule Mr Perera in two classes at Tuesday 4:00–5:00 pm is blocked at the database level before saving.",
      },
      {
        title: "Teacher logins with their own timetable and make-up classes",
        example:
          "Teachers sign in on their phone to see today's schedule, add make-up sessions, and view only their own classes.",
      },
      {
        title: "Session marking with a 3-day window",
        example:
          "Sessions lock automatically 3 days after the class date; late edits go through an owner-approved correction request.",
      },
      {
        title: "Monthly student fees (cash and bank) and admission fees",
        example:
          "Record cash or bank transfers per student and class, generate sequential receipts, and download receipt PDFs.",
      },
      {
        title: "Teacher salary per class per month with a PDF invoice",
        example:
          "Percentage or fixed-per-session payouts are calculated from completed sessions and exported as downloadable PDF invoices.",
      },
      {
        title: "Monthly PDF reports",
        example:
          "Export monthly fee collection, pending fees, and teacher salary summaries formatted for printing or sharing.",
      },
      {
        title: "Push and in-app notifications",
        example:
          "Teachers receive marking reminders before the 3-day window closes, and owners receive weekly unpaid-fee summaries.",
      },
      {
        title: "Owner and teacher roles",
        example:
          "Owners manage fees, salaries, and students; teachers mark sessions and view their own payout history.",
      },
    ],
  },
  howItWorks: {
    heading: "How it works",
    steps: [
      {
        step: "01",
        title: "We set up your college",
        detail:
          "We provision your isolated college workspace, default Grades 1–13, and send your owner login link.",
      },
      {
        step: "02",
        title: "You add teachers, students and classes",
        detail:
          "Create your academic year, register teachers and students, and build your weekly timetable.",
      },
      {
        step: "03",
        title: "Teachers mark sessions",
        detail:
          "Each teacher signs in on their phone to mark completed classes within the 3-day window.",
      },
      {
        step: "04",
        title: "You pay and report",
        detail:
          "Collect monthly student fees, issue teacher salary invoices, and export monthly PDF reports.",
      },
    ],
  },
  security: {
    heading: "Privacy and security",
    subheading: "Enforced in database row-level security and server checks, not just UI hiding.",
    items: [
      {
        title: "Each college is isolated from the others",
        detail:
          "Every record is scoped by college ID with Postgres Row Level Security policies so no college can ever read another college's data.",
      },
      {
        title: "Teachers never see fees",
        detail:
          "Teachers have zero database or API access to student fee records, admission fees, or other teachers' salaries.",
      },
      {
        title: "The platform operator cannot read your student or fee data",
        detail:
          "Super admin access is restricted to college provisioning, billing, and status; student, fee, salary, and timetable tables are excluded.",
      },
      {
        title: "Role-based access and HTTPS",
        detail:
          "Every request verifies an authenticated session cookie, active college membership, and role over HTTPS.",
      },
    ],
  },
  faq: {
    heading: "Frequently asked questions",
    items: [
      {
        q: "Does it work on phones?",
        a: "Yes. Both the Owner and Teacher portals are mobile-first web apps that can also be installed to your phone's home screen.",
      },
      {
        q: "Does it need an internet connection?",
        a: "Yes. All timetable clash checks, fee receipts, and session marking sync directly with the server so everyone sees up-to-date records.",
      },
      {
        q: "Can a teacher work at two colleges?",
        a: "Yes. A single email account can hold memberships in multiple colleges and switch between them from the college picker.",
      },
      {
        q: "Does it process online card payments?",
        a: "No. It records cash and bank transfer payments you collect directly and generates sequential receipts and invoices.",
      },
      {
        q: "What languages are supported?",
        a: "The interface is in English today, with Sinhala and Tamil font fallback support for any college, student, or class names you enter.",
      },
      {
        q: "How does setup work?",
        a: "Book a demo via WhatsApp or phone. Once confirmed, we create your college workspace and email you a link to set your password.",
      },
      {
        q: "How is our college data kept safe?",
        a: "Data is stored in Postgres with strict per-college Row Level Security, automated backups on the production database, and HTTPS encryption.",
      },
      {
        q: "What happens if a subscription lapses?",
        a: "After the billing end date, you get a grace period with a reminder banner. If still unpaid after grace, operational data locks (never deleted) while your Subscription page remains open to renew.",
      },
      {
        q: "What does the one-time payment include?",
        a: "When offered on a plan, the one-time payment covers a single upfront bank transfer with no recurring monthly or yearly renewals. You receive the exact features and student limit of that plan, including hosting and support for the stated term or for as long as the service operates.",
      },
    ],
  },
  cta: {
    heading: "Ready to replace the spreadsheets?",
    subheading:
      "Book a short walkthrough for your tutorial college or sign in to your workspace.",
    primaryCta: "Book a demo",
    secondaryCta: "Log in",
  },
};
