"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  X,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  CalendarDays,
  BookOpen,
  Users,
  GraduationCap,
  Clock,
  CreditCard,
  Inbox,
  Banknote,
  FileSpreadsheet,
  Building2,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/Button";

const GUIDE_STORAGE_KEY = "bb_owner_guide_seen_v1";

interface TourStep {
  id: string;
  title: string;
  description: string;
  actions: string[];
  tip: string;
  href: string;
  ctaLabel: string;
  selectors: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: "year",
    title: "Select or Create Academic Year",
    description:
      "Every class, student enrolment, fee record, and salary ledger is scoped to an academic year (such as 2026).",
    actions: [
      "Click the Year pill in the header to switch between years.",
      "Create a new year or run Start Next Year when promoting students.",
    ],
    tip: "Past years remain safely readable for historical reports and receipts.",
    href: "/owner/more/next-year",
    ctaLabel: "Start Next Year",
    selectors: ['[data-tour="year-selector"]'],
    icon: CalendarDays,
  },
  {
    id: "academic",
    title: "Configure Grades & Subjects",
    description:
      "Define the curriculum your college teaches before creating classes or assigning teachers.",
    actions: [
      "Enable the Grades you offer (e.g., Grade 10, 11, 12, or A/L).",
      "Add or toggle Subjects such as Mathematics, Physics, Chemistry, or English.",
    ],
    tip: "Hiding unused grades keeps dropdowns clean across your whole portal.",
    href: "/owner/more/academic",
    ctaLabel: "Open Grades & Subjects",
    selectors: ['[data-tour-href="/owner/more/academic"]', '[data-tour-href="/owner/more"]'],
    icon: BookOpen,
  },
  {
    id: "teachers",
    title: "Add Teachers & Staff Logins",
    description:
      "Register your instructors so you can assign them to classes and let them mark attendance/sessions.",
    actions: [
      "Click Add Teacher with their full name, email, and phone number.",
      "Teachers get their own /teacher portal for Today's Schedule and Salary.",
      "If you teach classes too, turn on Owner Teaching Mode in Profile & Settings.",
    ],
    tip: "Teachers can only view their own classes and salaries — never college fee totals.",
    href: "/owner/teachers",
    ctaLabel: "Go to Teachers",
    selectors: ['[data-tour-href="/owner/teachers"]', '[data-tour-href="/owner/more"]'],
    icon: Users,
  },
  {
    id: "classes",
    title: "Create Classes & Fee Terms",
    description:
      "A Class pairs a Grade, Subject, and Teacher with its monthly student fee and teacher payout rules.",
    actions: [
      "Set the Monthly Fee (LKR) charged to each student.",
      "Set the Teacher Share per paid student and Required Monthly Sessions.",
    ],
    tip: "You can update fee terms for future months without altering past receipts.",
    href: "/owner/classes",
    ctaLabel: "Go to Classes",
    selectors: ['[data-tour-href="/owner/classes"]', '[data-tour-href="/owner/more"]'],
    icon: BookOpen,
  },
  {
    id: "students",
    title: "Register Students & Enrol in Classes",
    description:
      "Add student profiles once and enrol them into one or multiple classes for the active academic year.",
    actions: [
      "Add student & guardian contact details plus admission fee status.",
      "Open a class or student profile to enrol them into their subjects.",
    ],
    tip: "Your active student capacity is determined by your current subscription plan.",
    href: "/owner/students",
    ctaLabel: "Go to Students",
    selectors: ['[data-tour-href="/owner/students"]', '[data-tour-href="/owner/classes"]'],
    icon: GraduationCap,
  },
  {
    id: "timetable",
    title: "Build a Clash-Free Weekly Timetable",
    description:
      "Schedule recurring weekly time slots for each class with real-time conflict protection.",
    actions: [
      "Pick a weekday, start time, and end time for each class slot.",
      "BatchBook blocks teacher double-bookings and enforces your room limit.",
    ],
    tip: "Change your college room count anytime in All Settings → College Profile.",
    href: "/owner/timetable",
    ctaLabel: "Open Timetable",
    selectors: ['[data-tour-href="/owner/timetable"]'],
    icon: Clock,
  },
  {
    id: "fees",
    title: "Collect Student Fees & Issue Receipts",
    description:
      "Generate monthly fee records and collect payments via Cash or Bank Transfer with instant PDF receipts.",
    actions: [
      "Filter by class or month to see Paid and Unpaid students.",
      "Use Split Collect or Batch Mark Paid to record payments in seconds.",
      "Download branded PDF receipts with your college logo.",
    ],
    tip: "Collected fees automatically link into teacher salary calculations.",
    href: "/owner/fees",
    ctaLabel: "Open Fee Collection",
    selectors: ['[data-tour-href="/owner/fees"]'],
    icon: CreditCard,
  },
  {
    id: "requests",
    title: "Review Class Marking & Teacher Requests",
    description:
      "Teachers mark scheduled classes as Held or Missed from their portal. Any corrections appear here.",
    actions: [
      "Approve or reject teacher session correction requests.",
      "Track extra/makeup classes scheduled by teachers.",
    ],
    tip: "The Attention tile on your dashboard alerts you whenever requests are pending.",
    href: "/owner/requests",
    ctaLabel: "Open Requests",
    selectors: ['[data-tour-href="/owner/requests"]', '[data-tour-href="/owner/more"]'],
    icon: Inbox,
  },
  {
    id: "salary",
    title: "Calculate & Pay Teacher Salaries",
    description:
      "Teacher payouts unlock automatically once held sessions reach each class's required session count.",
    actions: [
      "Review On Hold, Ready, and Paid class earnings per teacher.",
      "Issue consolidated monthly salary payments with downloadable PDF invoices.",
    ],
    tip: "Teachers can view and download their own salary invoices from /teacher/salary.",
    href: "/owner/salary",
    ctaLabel: "Open Salary",
    selectors: ['[data-tour-href="/owner/salary"]', '[data-tour-href="/owner/fees"]'],
    icon: Banknote,
  },
  {
    id: "reports",
    title: "Monthly Reports & CSV Data Export",
    description:
      "Audit your college's monthly revenue, unpaid balances, and teacher payroll in one place.",
    actions: [
      "Download monthly Financial & Salary PDF statements.",
      "Export Students, Classes, Enrolments, Fees, and Salaries to CSV anytime.",
    ],
    tip: "Report totals always match your Fee and Salary screens to the rupee.",
    href: "/owner/reports",
    ctaLabel: "Open Reports",
    selectors: ['[data-tour-href="/owner/reports"]', '[data-tour-href="/owner/more"]'],
    icon: FileSpreadsheet,
  },
  {
    id: "college-profile",
    title: "College Branding, Rooms & Public Site",
    description:
      "Customize how your college appears on PDF receipts, reports, and your public website.",
    actions: [
      "Upload your college logo (automatically themes your public website).",
      "Update address, phone, opening hours, and classroom count.",
    ],
    tip: "Public college websites can be enabled for eligible plans by the platform admin.",
    href: "/owner/more/college",
    ctaLabel: "College Profile",
    selectors: ['[data-tour-href="/owner/more/college"]', '[data-tour-href="/owner/more"]'],
    icon: Building2,
  },
  {
    id: "subscription",
    title: "Manage Subscription & Billing",
    description:
      "Check your active plan, student capacity, renewal dates, and payment receipts.",
    actions: [
      "Switch between the Subscription and Billing & Payments tabs.",
      "View bank transfer details and submit I Have Paid notices with proof.",
    ],
    tip: "Download official platform subscription PDF receipts from Billing & Payments.",
    href: "/owner/more/subscription",
    ctaLabel: "Subscription & Billing",
    selectors: ['[data-tour-href="/owner/more/subscription"]', '[data-tour-href="/owner/more"]'],
    icon: ShieldCheck,
  },
  {
    id: "help",
    title: "Replay This Guide Anytime",
    description:
      "You're ready to run your college! Click this ? button in the header whenever you want to replay this interactive tour.",
    actions: [
      "Use ← / → arrow keys or the step dots to jump to any section.",
      "Visit /guide anytime for the full printable owner & teacher handbook.",
    ],
    tip: "You can also press Esc anytime to close this walkthrough.",
    href: "/guide",
    ctaLabel: "Open Full Handbook",
    selectors: ['[data-tour="help-button"]'],
    icon: HelpCircle,
  },
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

type Placement = "right" | "bottom" | "top" | "center";

function findVisibleTarget(selectors: string[]): TargetRect | null {
  if (typeof document === "undefined") return null;
  for (const sel of selectors) {
    const nodes = document.querySelectorAll(sel);
    for (const node of Array.from(nodes)) {
      const el = node as HTMLElement;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        return { top: r.top, left: r.left, width: r.width, height: r.height };
      }
    }
  }
  return null;
}

function AnimatedPointerArrow({ placement }: { placement: Placement }) {
  if (placement === "center") return null;

  if (placement === "right") {
    return (
      <div
        aria-hidden="true"
        className="w-8 h-8 rounded-full bg-primary text-on-primary shadow-lg flex items-center justify-center animate-bounce motion-reduce:animate-none"
        style={{ animationDuration: "1.1s" }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path
            d="M20 12H4M4 12L10 6M4 12L10 18"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }

  if (placement === "bottom") {
    return (
      <div
        aria-hidden="true"
        className="w-8 h-8 rounded-full bg-primary text-on-primary shadow-lg flex items-center justify-center animate-bounce motion-reduce:animate-none"
        style={{ animationDuration: "1.1s" }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 20V4M12 4L6 10M12 4L18 10"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="w-8 h-8 rounded-full bg-primary text-on-primary shadow-lg flex items-center justify-center animate-bounce motion-reduce:animate-none"
      style={{ animationDuration: "1.1s" }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 4V20M12 20L6 14M12 20L18 14"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function OwnerOnboardingGuide({ collegeName }: { collegeName?: string }) {
  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState({ w: 1280, h: 800 });
  const rafRef = useRef<number | null>(null);

  const markSeen = useCallback(() => {
    try {
      window.localStorage.setItem(GUIDE_STORAGE_KEY, "1");
    } catch {}
  }, []);

  const closeGuide = useCallback(() => {
    markSeen();
    setOpen(false);
  }, [markSeen]);

  const measureTarget = useCallback(() => {
    const step = TOUR_STEPS[stepIndex];
    if (!step) return;
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    const rect = findVisibleTarget(step.selectors);
    setTargetRect(rect);
  }, [stepIndex]);

  useEffect(() => {
    const handleManualOpen = () => {
      setStepIndex(0);
      setOpen(true);
    };

    const handleAutoOpen = () => {
      try {
        if (window.localStorage.getItem(GUIDE_STORAGE_KEY) === "1") {
          return;
        }
      } catch {}
      setStepIndex(0);
      setOpen(true);
    };

    window.addEventListener("bb-open-owner-guide", handleManualOpen);
    window.addEventListener("bb-auto-open-owner-guide", handleAutoOpen);
    return () => {
      window.removeEventListener("bb-open-owner-guide", handleManualOpen);
      window.removeEventListener("bb-auto-open-owner-guide", handleAutoOpen);
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    const scheduleMeasure = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(measureTarget);
    };

    scheduleMeasure();
    window.addEventListener("resize", scheduleMeasure);
    window.addEventListener("scroll", scheduleMeasure, true);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", scheduleMeasure);
      window.removeEventListener("scroll", scheduleMeasure, true);
    };
  }, [open, stepIndex, measureTarget]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeGuide();
      } else if (e.key === "ArrowRight") {
        setStepIndex((prev) => Math.min(TOUR_STEPS.length - 1, prev + 1));
      } else if (e.key === "ArrowLeft") {
        setStepIndex((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, closeGuide]);

  if (!open) return null;

  const current = TOUR_STEPS[stepIndex];
  const StepIcon = current.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const stepLabel = `Step ${stepIndex + 1} of ${TOUR_STEPS.length}`;

  const PAD = 6;
  const spot = targetRect
    ? {
        top: Math.max(4, targetRect.top - PAD),
        left: Math.max(4, targetRect.left - PAD),
        width: targetRect.width + PAD * 2,
        height: targetRect.height + PAD * 2,
      }
    : null;

  const cardW = Math.min(390, viewport.w - 24);
  const approxCardH = 440;
  let placement: Placement = "center";
  let cardStyle: React.CSSProperties = {};
  let arrowStyle: React.CSSProperties = {};

  if (spot) {
    const targetCenterX = spot.left + spot.width / 2;
    const targetCenterY = spot.top + spot.height / 2;

    if (viewport.w >= 1024 && spot.left < 280 && spot.left + spot.width + cardW + 52 < viewport.w) {
      placement = "right";
      const cardLeft = spot.left + spot.width + 44;
      const cardTop = Math.min(
        Math.max(16, targetCenterY - 140),
        Math.max(16, viewport.h - approxCardH - 16)
      );
      cardStyle = { left: cardLeft, top: cardTop, width: cardW };
      arrowStyle = {
        left: spot.left + spot.width + 6,
        top: Math.max(16, Math.min(viewport.h - 44, targetCenterY - 16)),
      };
    } else if (spot.top + spot.height + approxCardH + 44 < viewport.h) {
      placement = "bottom";
      const cardLeft = Math.min(
        Math.max(12, targetCenterX - cardW / 2),
        Math.max(12, viewport.w - cardW - 12)
      );
      const cardTop = spot.top + spot.height + 40;
      cardStyle = { left: cardLeft, top: cardTop, width: cardW };
      arrowStyle = {
        left: Math.max(16, Math.min(viewport.w - 44, targetCenterX - 16)),
        top: spot.top + spot.height + 6,
      };
    } else {
      placement = "top";
      const cardLeft = Math.min(
        Math.max(12, targetCenterX - cardW / 2),
        Math.max(12, viewport.w - cardW - 12)
      );
      const cardBottom = Math.max(16, viewport.h - spot.top + 40);
      cardStyle = { left: cardLeft, bottom: cardBottom, width: cardW };
      arrowStyle = {
        left: Math.max(16, Math.min(viewport.w - 44, targetCenterX - 16)),
        top: Math.max(12, spot.top - 36),
      };
    }
  } else {
    placement = "center";
    cardStyle = {
      left: Math.max(12, (viewport.w - cardW) / 2),
      top: Math.max(16, (viewport.h - approxCardH) / 2),
      width: cardW,
    };
  }

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-guide-title"
    >
      {/* Click-catcher backdrop */}
      <div
        className={`fixed inset-0 ${spot ? "bg-transparent" : "bg-black/60 backdrop-blur-[2px]"}`}
        onClick={closeGuide}
      />

      {/* Spotlight Cutout around real UI element */}
      {spot && (
        <div
          aria-hidden="true"
          className="fixed pointer-events-none rounded-[8px] ring-2 ring-primary transition-all duration-300 ease-out motion-reduce:transition-none"
          style={{
            top: spot.top,
            left: spot.left,
            width: spot.width,
            height: spot.height,
            boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.58)",
          }}
        >
          <span className="absolute -inset-1 rounded-[10px] border-2 border-primary/50 animate-ping motion-reduce:animate-none" />
        </div>
      )}

      {/* Animated Directional Arrow pointing at the highlighted element */}
      {spot && placement !== "center" && (
        <div
          className="fixed pointer-events-none z-50 transition-all duration-300 ease-out motion-reduce:transition-none"
          style={arrowStyle}
        >
          <AnimatedPointerArrow placement={placement} />
        </div>
      )}

      {/* Floating Explanation Card */}
      <div
        className="fixed z-50 rounded-[10px] border border-border bg-surface shadow-2xl transition-all duration-300 ease-out motion-reduce:transition-none max-h-[85vh] overflow-y-auto animate-scale-in"
        style={cardStyle}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-[6px] bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-primary truncate">
                {collegeName ? `${collegeName} • Complete Guide` : "Owner Complete Guide"}
              </div>
              <div className="text-[11px] text-text-muted">{stepLabel}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={closeGuide}
            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-text-muted hover:text-text-main hover:bg-background transition-colors cursor-pointer shrink-0"
            aria-label="Close guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <StepIcon className="w-4 h-4 text-primary shrink-0" />
            <h2 id="owner-guide-title" className="font-serif font-semibold text-base text-text-main">
              {current.title}
            </h2>
          </div>

          <p className="text-xs sm:text-sm text-text-muted leading-relaxed">{current.description}</p>

          <ul className="space-y-1.5 text-xs text-text-main">
            {current.actions.map((action) => (
              <li key={action} className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                <span className="leading-snug">{action}</span>
              </li>
            ))}
          </ul>

          <div className="px-2.5 py-2 rounded-[6px] bg-primary-soft/50 border border-primary/20 text-[11px] text-text-main">
            <strong className="text-primary">Tip:</strong> {current.tip}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1 flex-wrap" role="tablist" aria-label="Tour steps">
              {TOUR_STEPS.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === stepIndex}
                  aria-label={`Go to Step ${idx + 1}: ${s.title}`}
                  onClick={() => setStepIndex(idx)}
                  className={`h-1.5 rounded-full transition-all duration-200 motion-reduce:transition-none cursor-pointer ${
                    idx === stepIndex
                      ? "w-5 bg-primary"
                      : idx < stepIndex
                        ? "w-1.5 bg-primary/50"
                        : "w-1.5 bg-border hover:bg-text-muted"
                  }`}
                />
              ))}
            </div>

            <Link
              href={current.href}
              onClick={closeGuide}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline shrink-0"
            >
              <span>{current.ctaLabel}</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-border bg-background/60">
          <button
            type="button"
            onClick={closeGuide}
            className="text-xs font-medium text-text-muted hover:text-text-main px-1.5 py-1 cursor-pointer"
          >
            Skip
          </button>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
              >
                <ArrowLeft className="w-3.5 h-3.5 mr-1" />
                Back
              </Button>
            )}

            {isLast ? (
              <Button type="button" size="sm" onClick={closeGuide}>
                <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                Done
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => setStepIndex((prev) => Math.min(TOUR_STEPS.length - 1, prev + 1))}
              >
                Next
                <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
