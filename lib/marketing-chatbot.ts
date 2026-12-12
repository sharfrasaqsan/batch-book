import { MARKETING_PLANS } from "@/content/pricing";

export interface ChatLink {
  label: string;
  href: string;
  external?: boolean;
}

export interface ChatReply {
  topicId: string;
  answer: string;
  links?: ChatLink[];
  followUps?: string[];
}

interface IntentRule {
  id: string;
  priority?: number;
  keywords: string[];
  phrases?: string[];
  respond: (demoUrl: string | null, isRepeat: boolean) => Omit<ChatReply, "topicId">;
}

const starter = MARKETING_PLANS.find((p) => p.id === "starter");
const growth = MARKETING_PLANS.find((p) => p.id === "growth");
const unlimited = MARKETING_PLANS.find((p) => p.id === "unlimited");

const RULES: IntentRule[] = [
  {
    id: "internal_data_guard",
    priority: 10,
    keywords: ["internal", "secret", "secrets", "password", "passwords", "boss", "admin", "database", "dump", "hack", "leak", "private data", "other college", "other colleges"],
    phrases: [
      "internal data",
      "show me your data",
      "see your data",
      "if im your boss",
      "if i am your boss",
      "college data",
      "student data",
      "show me database",
    ],
    respond: (_demoUrl, isRepeat) =>
      isRepeat
        ? {
            answer:
              "Still a firm no, Boss! 😄 I genuinely have zero access to any live database, passwords, or private college records—this chat runs 100% in your browser on public BatchBook info only.\n\nIf you'd like to preview how the real screens look, you can inspect our privacy-blurred UI screenshots in the Visual Guide or start your own empty 14-day trial!",
            links: [
              { label: "See Blurred UI Screenshots", href: "/guide" },
              { label: "Start 14-Day Free Trial", href: "/demo" },
            ],
            followUps: ["What are the pricing plans?", "How does security isolation work?"],
          }
        : {
            answer:
              "Nice try, Boss! 😄 Even if you ask nicely, I can't show any internal data, student lists, or private college records—I'm strictly a public assistant running in your browser with zero database access.\n\nTo see how BatchBook actually looks inside, you can browse our privacy-blurred UI screenshots or start a fresh 14-day free trial for your own college!",
            links: [
              { label: "View Real UI Screenshots", href: "/guide" },
              { label: "Book a Live Demo", href: "/demo" },
            ],
            followUps: ["How does security isolation work?", "What are the pricing plans?"],
          },
  },
  {
    id: "negative_redirect",
    priority: 5,
    keywords: ["nope", "nah", "not that", "neither", "something else", "cancel"],
    phrases: ["dont want", "don't want", "not what i asked", "something else"],
    respond: (demoUrl) => ({
      answer:
        "Got it, my bad! Let's try a different direction — what would be most helpful right now? You can ask me about LKR pricing, see real UI screenshots, or talk directly to our team.",
      links: [
        ...(demoUrl ? [{ label: "Chat on WhatsApp", href: demoUrl, external: true }] : []),
        { label: "View Pricing", href: "/pricing" },
        { label: "See Screenshots", href: "/guide" },
      ],
      followUps: [
        "What are the pricing plans?",
        "How does the one-time plan work?",
        "How are teacher salaries calculated?",
      ],
    }),
  },
  {
    id: "thanks",
    keywords: ["thank", "thanks", "thank you", "awesome", "great", "cool", "nice", "perfect", "super"],
    respond: () => ({
      answer:
        "You're very welcome! Always happy to help. If you'd like to see BatchBook in action or try the 14-day free trial for your college, just let me know!",
      followUps: ["Book a Demo", "What are the pricing plans?"],
    }),
  },
  {
    id: "who_are_you",
    keywords: ["who are you", "bot", "robot", "ai", "human", "real", "name", "smart"],
    phrases: ["are you ai", "who are you", "who made you"],
    respond: (demoUrl) => ({
      answer:
        "I'm the BatchBook Assistant — built right into BatchBook to give you instant, accurate answers about tutorial college operations without making you wait! Want to talk to a real human on our team? I can connect you in one click.",
      links: [
        ...(demoUrl ? [{ label: "Talk on WhatsApp", href: demoUrl, external: true }] : []),
        { label: "Contact Us", href: "/contact" },
      ],
      followUps: ["What are the pricing plans?", "See real UI screenshots"],
    }),
  },
  {
    id: "greeting",
    keywords: ["hi", "hello", "hey", "ayubowan", "vanakkam", "good morning", "good afternoon", "good evening"],
    respond: () => ({
      answer:
        "Hello! Welcome to BatchBook 👋 I can help you with LKR pricing, 14-day free trials, bank transfer setup, clash-free timetables, teacher salaries, or our PDF user guide. What would you like to know?",
      followUps: [
        "What are the pricing plans?",
        "How does the one-time plan work?",
        "How do I pay by bank transfer?",
        "How are teacher salaries calculated?",
      ],
    }),
  },
  {
    id: "one_time",
    keywords: ["one-time", "one time", "onetime", "lifetime", "pay once", "forever"],
    phrases: ["one time", "one-time", "pay once", "lifetime access"],
    respond: (demoUrl) => ({
      answer:
        "One-time / lifetime plans are arranged individually based on your college's size and needs. Please contact the platform owner directly to discuss one-time options and setup!",
      links: [
        ...(demoUrl ? [{ label: "Discuss on WhatsApp", href: demoUrl, external: true }] : []),
        { label: "Contact Platform Owner", href: "/contact" },
        { label: "Read Terms", href: "/terms" },
      ],
      followUps: ["What are the pricing plans?", "How does the 14-day free trial work?"],
    }),
  },
  {
    id: "pricing",
    keywords: ["price", "pricing", "cost", "plan", "plans", "starter", "growth", "unlimited", "lkr", "monthly", "yearly", "discount"],
    phrases: ["how much", "per month", "pricing plans"],
    respond: () => ({
      answer: `We have 3 simple LKR plans (with 10% off yearly billing):\n• Starter (${starter?.studentLimit ?? 100} students): LKR ${(starter?.monthlyPrice ?? 1000).toLocaleString("en-LK")}/mo\n• Growth (${growth?.studentLimit ?? 300} students): LKR ${(growth?.monthlyPrice ?? 1500).toLocaleString("en-LK")}/mo — adds PDF reports, custom logo & Web Push\n• Unlimited (unlimited students): LKR ${(unlimited?.monthlyPrice ?? 2000).toLocaleString("en-LK")}/mo — adds multi-college & your own branded public college website.\n\nInterested in a one-time plan? Contact the platform owner to discuss.`,
      links: [
        { label: "Compare Plans on /pricing", href: "/pricing" },
        { label: "Contact Platform Owner", href: "/contact" },
      ],
      followUps: ["How does the 14-day free trial work?", "How do I pay by bank transfer?"],
    }),
  },
  {
    id: "trial_demo",
    keywords: ["trial", "free", "demo", "walkthrough", "test", "start", "register", "signup", "sign up"],
    phrases: ["free trial", "book a demo", "get started"],
    respond: (demoUrl) => ({
      answer:
        "Every new college can start with a 14-day free trial (no credit card required), or book a 15-minute live walkthrough where we show you timetables, fee receipts, and teacher salaries.",
      links: [
        { label: "Book a Demo", href: "/demo" },
        ...(demoUrl ? [{ label: "Chat on WhatsApp", href: demoUrl, external: true }] : []),
      ],
      followUps: ["What are the pricing plans?", "Download PDF User Guide"],
    }),
  },
  {
    id: "payment_bank",
    keywords: ["bank", "transfer", "slip", "cash", "pay", "payment", "receipt", "subscribe", "renewal", "renew"],
    phrases: ["bank transfer", "how to pay", "i have paid"],
    respond: () => ({
      answer:
        "We support manual bank transfers and cash payments — no credit card needed. Pick your plan on /pricing, view our bank details at the checkout step, transfer the amount, and upload your slip with your reference. Once verified, your college is activated immediately with a PDF receipt.",
      links: [{ label: "Subscribe on /pricing", href: "/pricing" }],
      followUps: ["What are the pricing plans?", "How does the 14-day free trial work?"],
    }),
  },
  {
    id: "timetable",
    keywords: ["timetable", "clash", "room", "rooms", "hall", "halls", "slot", "schedule", "overlap", "makeup"],
    phrases: ["clash check", "room limit", "weekly timetable"],
    respond: () => ({
      answer:
        "BatchBook prevents timetable clashes directly in the database: a teacher or class cannot be double-booked, and concurrent classes never exceed your college's configured classroom limit (1–20 halls). Teachers can also schedule extra/makeup sessions with the same clash protection.",
      links: [{ label: "Try Clash Simulator on /features", href: "/features" }],
      followUps: ["How are teacher salaries calculated?", "Does Unlimited include a college website?"],
    }),
  },
  {
    id: "fees_salary",
    keywords: ["fee", "fees", "salary", "salaries", "payroll", "invoice", "marking", "session", "sessions", "split", "teacher"],
    phrases: ["teacher salary", "fee collection", "class marking"],
    respond: () => ({
      answer:
        "Student fees are recorded as Cash, Bank, or Split Collect with numbered A4 PDF receipts. Teachers mark scheduled classes as Held/Missed from /teacher (within a 3-day window), and BatchBook automatically computes teacher salaries (Paid Students × Teacher Share) once required sessions are met — with consolidated PDF salary invoices.",
      links: [
        { label: "Try Salary Calculator", href: "/features" },
        { label: "See Step-by-Step Guide", href: "/guide" },
      ],
      followUps: ["Do teachers see college fees?", "Can I export data to CSV?"],
    }),
  },
  {
    id: "public_site",
    keywords: ["website", "public site", "subdomain", "domain", "logo", "branding"],
    phrases: ["college website", "public website", "own domain"],
    respond: () => ({
      answer:
        "The Unlimited plan includes a dedicated multi-page public website for your college (<your-college>.batchbook.lk) showing your live weekly timetable, classes, faculty directory, and campus contact info — themed automatically from your college logo.",
      links: [{ label: "View Unlimited Plan", href: "/pricing" }],
      followUps: ["What are the pricing plans?", "Is our college data private?"],
    }),
  },
  {
    id: "security_export",
    keywords: ["security", "safe", "private", "privacy", "isolation", "rls", "csv", "export", "backup"],
    phrases: ["teacher see fees", "export csv", "data safe", "security isolation"],
    respond: (_demoUrl, isRepeat) =>
      isRepeat
        ? {
            answer:
              "To add more detail: even our platform Super Admin cannot browse a college's student list, fees, or salaries—only aggregate counts and subscription billing. And as an Owner, you can export your own college's data to CSV anytime.",
            links: [{ label: "Read Security Architecture", href: "/security" }],
            followUps: ["Where can I get the PDF User Guide?", "Book a Demo"],
          }
        : {
            answer:
              "Every college is isolated by Postgres Row Level Security (RLS). Teachers only see their own classes and salaries — never other teachers' pay or college fee ledgers. Owners can export students, classes, enrolments, fees, and salaries to CSV anytime.",
            links: [{ label: "Read Security Architecture", href: "/security" }],
            followUps: ["Where can I get the PDF User Guide?", "How do I contact support?"],
          },
  },
  {
    id: "guide_pdf",
    keywords: ["guide", "pdf", "manual", "handbook", "help", "tutorial", "how to use", "documentation", "screenshot", "screenshots", "preview"],
    phrases: ["user guide", "pdf guide", "step by step", "ui screenshots"],
    respond: () => ({
      answer:
        "You can inspect our real (privacy-blurred) UI screenshots online in the Visual Guide or download the complete illustrated PDF Handbook from login to teacher salary payout.",
      links: [
        { label: "Open Visual Guide", href: "/guide" },
        { label: "Download PDF Handbook", href: "/docs/BatchBook-Complete-User-Guide.pdf", external: true },
      ],
      followUps: ["Book a Demo", "What are the pricing plans?"],
    }),
  },
  {
    id: "contact_support",
    keywords: ["contact", "whatsapp", "phone", "call", "email", "support", "human", "agent", "talk"],
    phrases: ["contact support", "talk to someone", "talk to a human"],
    respond: (demoUrl) => ({
      answer:
        "You can reach our team directly via WhatsApp for the fastest reply, or send us a message on the Contact page.",
      links: [
        ...(demoUrl ? [{ label: "Chat on WhatsApp", href: demoUrl, external: true }] : []),
        { label: "Open Contact Page", href: "/contact" },
      ],
    }),
  },
];

export function getMarketingBotReply(
  rawInput: string,
  demoUrl: string | null,
  options?: { lastTopicId?: string | null }
): ChatReply {
  const input = rawInput.trim().toLowerCase();
  if (!input) {
    return {
      topicId: "empty",
      answer: "Please type a question or pick one of the quick topics below!",
      followUps: [
        "What are the pricing plans?",
        "How does the 14-day free trial work?",
        "How are teacher salaries calculated?",
      ],
    };
  }

  let bestRule: IntentRule | null = null;
  let bestScore = 0;

  for (const rule of RULES) {
    let score = 0;
    for (const phrase of rule.phrases || []) {
      if (input.includes(phrase)) score += 4;
    }
    for (const kw of rule.keywords) {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`\\b${escaped}\\b`, "i");
      if (re.test(input)) score += 2;
      else if (kw.length >= 4 && input.includes(kw)) score += 1;
    }
    if (score > 0 && rule.priority) {
      score += rule.priority;
    }
    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
    }
  }

  if (bestRule && bestScore > 0) {
    const isRepeat = options?.lastTopicId === bestRule.id;
    return {
      topicId: bestRule.id,
      ...bestRule.respond(demoUrl, isRepeat),
    };
  }

  return {
    topicId: "fallback",
    answer:
      "I'm not sure I caught that exact question, but I can help with BatchBook pricing, free trials, bank transfer payments, timetables, teacher salaries, security, or our PDF guide. You can also message our team directly!",
    links: [
      ...(demoUrl ? [{ label: "Ask on WhatsApp", href: demoUrl, external: true }] : []),
      { label: "Contact Us", href: "/contact" },
      { label: "View Guide", href: "/guide" },
    ],
    followUps: [
      "What are the pricing plans?",
      "How does the one-time plan work?",
      "How are teacher salaries calculated?",
    ],
  };
}
