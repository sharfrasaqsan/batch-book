"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  CreditCard,
  Search,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  FileText,
  Printer,
  Edit2,
  X,
  Phone,
  RefreshCw,
  Clock,
  ArrowRight,
  Filter,
  CheckCheck,
  Download,
  AlertTriangle,
  UserCheck,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Card } from "@/components/ui/Card";
import { StatusChip } from "@/components/ui/StatusChip";
import { MoneyText } from "@/components/ui/MoneyText";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Pagination } from "@/components/ui/Pagination";
import { ClassBadge } from "@/components/ui/ClassBadge";
import { formatLKR, splitPaymentProportionally } from "@/lib/money";
import type { FeeRecord, Student, PaymentMethod, AdmissionFeeStatus } from "@/types";

interface FeesClientViewProps {
  initialYearId: string;
}

const pastMonthSummaryCache = new Map<
  string,
  { month: string; label: string; collected: number; expected: number; pct: number }
>();

export function FeesClientView({ initialYearId }: FeesClientViewProps) {
  // Navigation Tabs
  // "grouped": Fee Desk (1 row per student — Unpaid / Paid / All)
  // "classes": Class Summary (Paid / Unpaid counts & amounts per class)
  // "pending": Arrears & Calls (Unpaid for selected month & earlier)
  // "admission": Admission fees management
  const [activeTab, setActiveTab] = useState<"grouped" | "classes" | "pending" | "admission">("grouped");

  // Selected Month (YYYY-MM)
  const currentMonthStr = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  };
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr());

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedClass, setSelectedClass] = useState<string>("all");
  const [selectedGrade, setSelectedGrade] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "unpaid" | "paid">("unpaid");

  // Data states
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [monthlyError, setMonthlyError] = useState<string | null>(null);
  const [pendingError, setPendingError] = useState<string | null>(null);
  const [admissionError, setAdmissionError] = useState<string | null>(null);
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [classesList, setClassesList] = useState<Array<{ id: string; name: string; grade: string }>>([]);
  const [gradesList, setGradesList] = useState<string[]>([]);
  const [monthlySummary, setMonthlySummary] = useState({
    totalExpected: 0,
    totalCollected: 0,
    totalUnpaid: 0,
    totalTeacherShare: 0,
    paidCount: 0,
    unpaidCount: 0,
    totalCount: 0,
  });
  const [pastMonthsSummary, setPastMonthsSummary] = useState<
    Array<{
      month: string;
      label: string;
      collected: number;
      expected: number;
      pct: number;
    }>
  >([]);

  // Pending view state
  const [pendingData, setPendingData] = useState<{
    pendingStudents: any[];
    unpaidAdmissionStudents: any[];
    totalPendingTuition: number;
    totalUnpaidAdmissionAmount: number;
  }>({
    pendingStudents: [],
    unpaidAdmissionStudents: [],
    totalPendingTuition: 0,
    totalUnpaidAdmissionAmount: 0,
  });
  const [loadingPending, setLoadingPending] = useState<boolean>(false);

  // Admission fees state
  const [admissionStudents, setAdmissionStudents] = useState<Array<Student & { grade?: string }>>([]);
  const [admissionSummary, setAdmissionSummary] = useState({
    paidCount: 0,
    unpaidCount: 0,
    notApplicableCount: 0,
    totalCollected: 0,
    totalCount: 0,
  });

  // BottomSheet State for a Student's Fees (Grouped View)
  const [selectedStudentSheet, setSelectedStudentSheet] = useState<{
    studentId: string;
    studentName: string;
    grade?: string;
    school?: string;
    guardianName?: string;
    guardianPhone?: string;
    fees: FeeRecord[];
  } | null>(null);

  // Payment form states inside sheet / modal
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethod>("cash");
  const [selectedPaymentDate, setSelectedPaymentDate] = useState<string>("");
  const [selectedFeeIds, setSelectedFeeIds] = useState<Set<string>>(new Set());
  const [isPartialMode, setIsPartialMode] = useState<boolean>(false);
  const [payAmounts, setPayAmounts] = useState<Record<string, string>>({});
  const [customTotalInput, setCustomTotalInput] = useState<string>("");
  const [submittingAction, setSubmittingAction] = useState<boolean>(false);

  // Edit Mid-Month Joiner Fee Modal
  const [adjustFeeModal, setAdjustFeeModal] = useState<FeeRecord | null>(null);
  const [editAmount, setEditAmount] = useState<string>("");
  const [editTeacherShare, setEditTeacherShare] = useState<string>("");
  const [editNote, setEditNote] = useState<string>("");
  const [adjustError, setAdjustError] = useState<string | null>(null);
  const [submittingAdjust, setSubmittingAdjust] = useState<boolean>(false);

  // Admission Fee Modal
  const [admissionModalStudent, setAdmissionModalStudent] = useState<(Student & { grade?: string }) | null>(null);
  const [admStatus, setAdmStatus] = useState<AdmissionFeeStatus>("paid");
  const [admAmount, setAdmAmount] = useState<string>("2500");
  const [admMethod, setAdmMethod] = useState<PaymentMethod>("cash");
  const [admDate, setAdmDate] = useState<string>("");
  const [admReceiptNo, setAdmReceiptNo] = useState<string>("");
  const [submittingAdmission, setSubmittingAdmission] = useState<boolean>(false);

  // Pagination states
  const [groupedPage, setGroupedPage] = useState<number>(1);
  const [groupedPageSize, setGroupedPageSize] = useState<number>(25);

  const [arrearsPage, setArrearsPage] = useState<number>(1);
  const [arrearsPageSize, setArrearsPageSize] = useState<number>(25);

  const [unpaidAdmPage, setUnpaidAdmPage] = useState<number>(1);
  const [unpaidAdmPageSize, setUnpaidAdmPageSize] = useState<number>(20);

  const [admissionPage, setAdmissionPage] = useState<number>(1);
  const [admissionPageSize, setAdmissionPageSize] = useState<number>(25);

  // Reset pages when filters change
  useEffect(() => {
    setGroupedPage(1);
    setArrearsPage(1);
    setUnpaidAdmPage(1);
    setAdmissionPage(1);
  }, [searchQuery, selectedClass, selectedGrade, statusFilter, selectedMonth]);

  // Printable Receipt Modal
  const [receiptModalNumber, setReceiptModalNumber] = useState<string | null>(null);
  const [receiptData, setReceiptData] = useState<any>(null);
  const [loadingReceipt, setLoadingReceipt] = useState<boolean>(false);

  // Toast / notification
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 4000);
  };

  // Month navigation helpers
  const handlePrevMonth = () => {
    const [yStr, mStr] = selectedMonth.split("-");
    let y = parseInt(yStr, 10);
    let m = parseInt(mStr, 10) - 1;
    if (m < 1) {
      m = 12;
      y--;
    }
    setSelectedMonth(`${y}-${String(m).padStart(2, "0")}`);
  };

  const handleNextMonth = () => {
    const [yStr, mStr] = selectedMonth.split("-");
    let y = parseInt(yStr, 10);
    let m = parseInt(mStr, 10) + 1;
    if (m > 12) {
      m = 1;
      y++;
    }
    setSelectedMonth(`${y}-${String(m).padStart(2, "0")}`);
  };

  const formatMonthTitle = (ym: string) => {
    const [y, m] = ym.split("-");
    const d = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1);
    return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  };

  // 1. Fetch monthly fees
  const fetchMonthlyFees = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setMonthlyError(null);

    try {
      const q = new URLSearchParams({
        yearId: initialYearId,
        month: selectedMonth,
        ...(isRefresh ? { sync: "true" } : {}),
      });

      const res = await fetch(`/api/owner/fees?${q.toString()}`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to load fee collections.");
      }

      const data = await res.json();
      setFees(data.fees || []);
      setMonthlySummary(data.summary || {});
      if (data.classes) setClassesList(data.classes);
      if (data.grades) setGradesList(data.grades);
    } catch (e: any) {
      const msg = e.message || "Failed to load monthly fees.";
      setMonthlyError(msg);
      showToast(msg, "error");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [initialYearId, selectedMonth]);

  // 2. Fetch pending arrears (selected month and earlier)
  const fetchPendingData = useCallback(async () => {
    setLoadingPending(true);
    setPendingError(null);
    try {
      const q = new URLSearchParams({
        yearId: initialYearId,
        upToMonth: selectedMonth,
      });
      const res = await fetch(`/api/owner/fees/pending?${q.toString()}`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to load pending fees.");
      }
      const data = await res.json();
      setPendingData(data);
    } catch (e: any) {
      const msg = e.message || "Failed to load pending arrears.";
      setPendingError(msg);
      showToast(msg, "error");
    } finally {
      setLoadingPending(false);
    }
  }, [initialYearId, selectedMonth]);

  // 3. Fetch admission fees
  const fetchAdmissionFees = useCallback(async () => {
    setLoading(true);
    setAdmissionError(null);
    try {
      const q = new URLSearchParams({
        yearId: initialYearId,
      });
      const res = await fetch(`/api/owner/fees/admission?${q.toString()}`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to load admission fees.");
      }
      const data = await res.json();
      setAdmissionStudents(data.students || []);
      setAdmissionSummary(data.summary || {});
    } catch (e: any) {
      const msg = e.message || "Failed to load admission fees.";
      setAdmissionError(msg);
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  }, [initialYearId]);

  useEffect(() => {
    if (activeTab === "grouped" || activeTab === "classes") {
      fetchMonthlyFees();
    } else if (activeTab === "pending") {
      fetchPendingData();
    } else if (activeTab === "admission") {
      fetchAdmissionFees();
    }
  }, [activeTab, fetchMonthlyFees, fetchPendingData, fetchAdmissionFees]);

  // Fetch compact summary for the past 2 months relative to selectedMonth
  useEffect(() => {
    let cancelled = false;
    const offsetMonth = (ym: string, delta: number) => {
      const [yStr, mStr] = ym.split("-");
      const d = new Date(parseInt(yStr, 10), parseInt(mStr, 10) - 1 + delta, 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    };
    const shortLabel = (ym: string) => {
      const [yStr, mStr] = ym.split("-");
      const d = new Date(parseInt(yStr, 10), parseInt(mStr, 10) - 1, 1);
      return d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
    };

    const m2 = offsetMonth(selectedMonth, -2);
    const m1 = offsetMonth(selectedMonth, -1);

    async function loadPastTwo() {
      try {
        const items: Array<{
          month: string;
          label: string;
          collected: number;
          expected: number;
          pct: number;
        }> = [];
        for (const m of [m2, m1]) {
          const cacheKey = `${initialYearId}_${m}`;
          const cached = pastMonthSummaryCache.get(cacheKey);
          if (cached) {
            items.push(cached);
            continue;
          }
          const res = await fetch(
            `/api/owner/fees?yearId=${encodeURIComponent(initialYearId)}&month=${m}&summaryOnly=true`
          );
          if (res.ok) {
            const data = await res.json();
            const sum = data.summary || {};
            const collected = sum.totalCollected || 0;
            const expected = sum.totalExpected || 0;
            const pct = expected > 0 ? Math.round((collected / expected) * 100) : 0;
            const entry = { month: m, label: shortLabel(m), collected, expected, pct };
            pastMonthSummaryCache.set(cacheKey, entry);
            items.push(entry);
          }
        }
        if (!cancelled) setPastMonthsSummary(items);
      } catch {
        // non-fatal
      }
    }
    loadPastTwo();
    return () => {
      cancelled = true;
    };
  }, [initialYearId, selectedMonth]);

  // Group fees by student for Fee Desk (supports Unpaid / Paid / All)
  const groupedStudents = useMemo(() => {
    const map = new Map<
      string,
      {
        studentId: string;
        studentName: string;
        grade?: string;
        school?: string;
        fees: FeeRecord[];
        totalDue: number;
        totalPaid: number;
        unpaidCount: number;
        paidCount: number;
      }
    >();

    const q = searchQuery.trim().toLowerCase();

    for (const f of fees) {
      if (selectedClass !== "all" && f.classId !== selectedClass) continue;
      if (selectedGrade !== "all" && f.grade !== selectedGrade) continue;

      if (q) {
        const matchName = (f.studentName || "").toLowerCase().includes(q);
        const matchClass = (f.className || "").toLowerCase().includes(q);
        const matchReceipt = (f.receiptNo || "").toLowerCase().includes(q);
        if (!matchName && !matchClass && !matchReceipt) continue;
      }

      if (!map.has(f.studentId)) {
        map.set(f.studentId, {
          studentId: f.studentId,
          studentName: f.studentName || "Student",
          grade: f.grade,
          school: (f as any).school,
          fees: [],
          totalDue: 0,
          totalPaid: 0,
          unpaidCount: 0,
          paidCount: 0,
        });
      }

      const entry = map.get(f.studentId)!;
      const paid = f.status === "paid" ? f.amount || 0 : Math.min(f.amount || 0, f.paidAmount || 0);
      const remaining = Math.max(0, (f.amount || 0) - paid);
      entry.fees.push(f);
      entry.totalPaid += paid;
      entry.totalDue += remaining;
      if (f.status === "paid") entry.paidCount++;
      else entry.unpaidCount++;
    }

    return Array.from(map.values())
      .filter((s) => {
        if (statusFilter === "unpaid") return s.unpaidCount > 0;
        if (statusFilter === "paid") return s.unpaidCount === 0 && s.paidCount > 0;
        return true;
      })
      .sort((a, b) => a.studentName.localeCompare(b.studentName));
  }, [fees, searchQuery, selectedClass, selectedGrade, statusFilter]);

  // Class-by-class Paid/Unpaid Summary for the selected month
  const classSummaryRows = useMemo(() => {
    const map = new Map<
      string,
      {
        classId: string;
        className: string;
        grade: string;
        totalStudents: number;
        paidCount: number;
        partialCount: number;
        unpaidCount: number;
        collectedAmount: number;
        pendingAmount: number;
        expectedAmount: number;
      }
    >();

    for (const f of fees) {
      if (selectedGrade !== "all" && f.grade !== selectedGrade) continue;

      if (!map.has(f.classId)) {
        map.set(f.classId, {
          classId: f.classId,
          className: f.className || "Class",
          grade: f.grade || "",
          totalStudents: 0,
          paidCount: 0,
          partialCount: 0,
          unpaidCount: 0,
          collectedAmount: 0,
          pendingAmount: 0,
          expectedAmount: 0,
        });
      }

      const row = map.get(f.classId)!;
      const amt = f.amount || 0;
      const paid = f.status === "paid" ? amt : Math.min(amt, f.paidAmount || 0);
      const rem = Math.max(0, amt - paid);

      row.totalStudents++;
      row.expectedAmount += amt;
      row.collectedAmount += paid;
      row.pendingAmount += rem;

      if (f.status === "paid") {
        row.paidCount++;
      } else {
        row.unpaidCount++;
        if (paid > 0) row.partialCount++;
      }
    }

    return Array.from(map.values()).sort((a, b) => a.className.localeCompare(b.className));
  }, [fees, selectedGrade]);

  // Filtered admission students
  const filteredAdmissionStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return admissionStudents.filter((s) => {
      if (selectedGrade !== "all" && s.grade !== selectedGrade) return false;
      if (q) {
        const matchName = (s.name || "").toLowerCase().includes(q);
        const matchGuardian = (s.guardianName || "").toLowerCase().includes(q);
        if (!matchName && !matchGuardian) return false;
      }
      return true;
    });
  }, [admissionStudents, searchQuery, selectedGrade]);

  // Tap a student card to open BottomSheet
  const handleOpenStudentSheet = (studentGroup: {
    studentId: string;
    studentName: string;
    grade?: string;
    fees: FeeRecord[];
  }) => {
    // find all fees for this student in the month (including paid ones if any)
    const studentMonthFees = fees.filter((f) => f.studentId === studentGroup.studentId);
    const unpaidSet = new Set<string>();
    const initialAmounts: Record<string, string> = {};
    let totalRem = 0;

    for (const f of studentMonthFees) {
      if (f.status !== "paid") {
        const rem = Math.max(0, (f.amount || 0) - (f.paidAmount || 0));
        if (rem > 0) {
          unpaidSet.add(f.id);
          initialAmounts[f.id] = String(rem);
          totalRem += rem;
        }
      }
    }

    setSelectedStudentSheet({
      studentId: studentGroup.studentId,
      studentName: studentGroup.studentName,
      grade: studentGroup.grade,
      fees: studentMonthFees,
    });
    setSelectedFeeIds(unpaidSet);
    setIsPartialMode(false);
    setPayAmounts(initialAmounts);
    setCustomTotalInput(totalRem > 0 ? String(totalRem) : "");
    setSelectedPaymentMethod("cash");
    setSelectedPaymentDate(new Date().toISOString().slice(0, 10));
  };

  const handleToggleFeeCheck = (fee: FeeRecord) => {
    const rem = Math.max(0, (fee.amount || 0) - (fee.paidAmount || 0));
    setSelectedFeeIds((prev) => {
      const next = new Set(prev);
      if (next.has(fee.id)) {
        next.delete(fee.id);
        setPayAmounts((pa) => ({ ...pa, [fee.id]: "0" }));
      } else {
        next.add(fee.id);
        setPayAmounts((pa) => ({ ...pa, [fee.id]: String(rem) }));
      }
      return next;
    });
  };

  const handleApplySplitEqually = () => {
    if (!selectedStudentSheet) return;
    const totalNum = parseFloat(customTotalInput);
    if (isNaN(totalNum) || totalNum <= 0) {
      showToast("Enter a valid positive amount to split.", "error");
      return;
    }

    const checkedUnpaid = selectedStudentSheet.fees
      .filter((f) => f.status !== "paid" && selectedFeeIds.has(f.id))
      .map((f) => ({
        id: f.id,
        remaining: Math.max(0, (f.amount || 0) - (f.paidAmount || 0)),
      }))
      .filter((i) => i.remaining > 0);

    if (checkedUnpaid.length === 0) {
      showToast("Select at least one unpaid class first.", "error");
      return;
    }

    const allocated = splitPaymentProportionally(checkedUnpaid, totalNum);
    setPayAmounts((prev) => {
      const next = { ...prev };
      for (const [fid, amt] of Object.entries(allocated)) {
        next[fid] = String(amt);
      }
      return next;
    });
  };

  const handleCollectSelectedOrSplit = async () => {
    if (!selectedStudentSheet) return;
    const items: Array<{ feeId: string; amount: number }> = [];

    for (const f of selectedStudentSheet.fees) {
      if (f.status === "paid" || !selectedFeeIds.has(f.id)) continue;
      const rem = Math.max(0, (f.amount || 0) - (f.paidAmount || 0));
      const amt = Math.round(parseFloat(payAmounts[f.id] || "0"));
      if (!isNaN(amt) && amt > 0) {
        items.push({ feeId: f.id, amount: Math.min(rem, amt) });
      }
    }

    if (items.length === 0) {
      showToast("Select at least one class with a payment amount above LKR 0.", "error");
      return;
    }

    setSubmittingAction(true);
    try {
      const res = await fetch(`/api/owner/fees/collect-split?yearId=${initialYearId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items,
          paymentMethod: selectedPaymentMethod,
          paidAt: selectedPaymentDate
            ? new Date(selectedPaymentDate).toISOString()
            : new Date().toISOString(),
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to record payment.");

      const totalPaidNow = items.reduce((acc, i) => acc + i.amount, 0);
      showToast(
        `Recorded ${formatLKR(totalPaidNow)} across ${items.length} class(es).`,
        "success"
      );
      await fetchMonthlyFees(true);
      setSelectedStudentSheet(null);
    } catch (e: any) {
      showToast(e.message || "Failed to record payment.", "error");
    } finally {
      setSubmittingAction(false);
    }
  };

  // Mark a single class fee paid
  const handleMarkSingleFeePaid = async (feeId: string) => {
    setSubmittingAction(true);
    try {
      const res = await fetch(`/api/owner/fees/${feeId}?yearId=${initialYearId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "paid",
          paymentMethod: selectedPaymentMethod,
          paidAt: selectedPaymentDate ? new Date(selectedPaymentDate).toISOString() : new Date().toISOString(),
        }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to mark fee paid.");

      showToast(`Payment recorded. Receipt: ${result.fee.receiptNo}`, "success");
      await fetchMonthlyFees(true);

      // Update local sheet state
      if (selectedStudentSheet) {
        setSelectedStudentSheet((prev) => {
          if (!prev) return null;
          return {
            ...prev,
            fees: prev.fees.map((f) => (f.id === feeId ? result.fee : f)),
          };
        });
      }
    } catch (e: any) {
      showToast(e.message || "Failed to record payment.", "error");
    } finally {
      setSubmittingAction(false);
    }
  };

  // Open Adjust Fee Modal (Mid-month joiners - requires note)
  const handleOpenAdjustFee = (fee: FeeRecord) => {
    setAdjustFeeModal(fee);
    setEditAmount(String(fee.amount));
    setEditTeacherShare(String(fee.teacherShare));
    setEditNote(fee.note || "");
    setAdjustError(null);
  };

  // Submit Adjust Fee with Note
  const handleSaveAdjustFee = async () => {
    if (!adjustFeeModal) return;

    const amountNum = parseFloat(editAmount);
    const teacherShareNum = parseFloat(editTeacherShare);

    if (isNaN(amountNum) || amountNum < 0) {
      setAdjustError("Please enter a valid non-negative fee amount.");
      return;
    }
    if (isNaN(teacherShareNum) || teacherShareNum < 0) {
      setAdjustError("Please enter a valid non-negative teacher share.");
      return;
    }
    if (teacherShareNum > amountNum) {
      setAdjustError("Teacher share cannot exceed the total monthly fee.");
      return;
    }
    if (!editNote.trim() || editNote.trim().length < 3) {
      setAdjustError("A short note explaining this adjustment is required (min 3 characters).");
      return;
    }

    setSubmittingAdjust(true);
    setAdjustError(null);

    try {
      const res = await fetch(`/api/owner/fees/${adjustFeeModal.id}?yearId=${initialYearId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amountNum,
          teacherShare: teacherShareNum,
          note: editNote.trim(),
        }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to adjust fee amounts.");

      showToast("Fee amount updated with note.", "success");
      setAdjustFeeModal(null);
      await fetchMonthlyFees(true);

      if (selectedStudentSheet) {
        setSelectedStudentSheet((prev) => {
          if (!prev) return null;
          return {
            ...prev,
            fees: prev.fees.map((f) => (f.id === adjustFeeModal.id ? result.fee : f)),
          };
        });
      }
    } catch (e: any) {
      setAdjustError(e.message || "Failed to save adjustments.");
    } finally {
      setSubmittingAdjust(false);
    }
  };

  // Revert single fee to unpaid
  const handleRevertUnpaid = async (fee: FeeRecord) => {
    if (!confirm(`Are you sure you want to revert payment for ${fee.studentName || "this student"}?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/owner/fees/${fee.id}?yearId=${initialYearId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "unpaid" }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to revert fee status.");

      showToast("Fee reverted to unpaid.", "success");
      await fetchMonthlyFees(true);
      if (selectedStudentSheet) {
        setSelectedStudentSheet((prev) => {
          if (!prev) return null;
          return {
            ...prev,
            fees: prev.fees.map((f) => (f.id === fee.id ? result.fee : f)),
          };
        });
      }
    } catch (e: any) {
      showToast(e.message || "Failed to revert fee.", "error");
    }
  };

  // Open Admission Fee Modal
  const handleOpenAdmissionModal = (student: Student & { grade?: string }) => {
    setAdmissionModalStudent(student);
    const existing = student.admissionFee;
    setAdmStatus(existing?.status || "paid");
    setAdmAmount(String(existing?.amount || 2500));
    setAdmMethod(existing?.method || "cash");
    setAdmDate(existing?.paidDate || new Date().toISOString().slice(0, 10));
    setAdmReceiptNo(existing?.receiptNo || "");
  };

  // Save Admission Fee
  const handleSaveAdmissionFee = async () => {
    if (!admissionModalStudent) return;
    setSubmittingAdmission(true);

    try {
      const payload: any = { status: admStatus };
      if (admStatus === "paid") {
        const amt = parseFloat(admAmount);
        if (isNaN(amt) || amt < 0) {
          throw new Error("Admission fee amount must be a positive number.");
        }
        payload.amount = amt;
        payload.method = admMethod;
        payload.paidDate = admDate || new Date().toISOString().slice(0, 10);
        payload.receiptNo = admReceiptNo.trim() || undefined;
      }

      const res = await fetch(
        `/api/owner/fees/admission/${admissionModalStudent.id}?yearId=${initialYearId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to update admission fee.");

      showToast(`Admission fee updated to ${admStatus}.`, "success");
      setAdmissionModalStudent(null);
      fetchAdmissionFees();
    } catch (e: any) {
      showToast(e.message || "Failed to update admission fee.", "error");
    } finally {
      setSubmittingAdmission(false);
    }
  };

  // View Receipt Preview
  const handleViewReceipt = async (receiptNo: string) => {
    setReceiptModalNumber(receiptNo);
    setLoadingReceipt(true);
    setReceiptData(null);

    try {
      const res = await fetch(`/api/owner/fees/receipt/${receiptNo}?yearId=${initialYearId}`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Receipt not found.");
      }
      const data = await res.json();
      setReceiptData(data.receipt);
    } catch (e: any) {
      showToast(e.message || "Failed to load receipt.", "error");
      setReceiptModalNumber(null);
    } finally {
      setLoadingReceipt(false);
    }
  };

  return (
    <div className="space-y-4 pb-16">
      {/* Toast Alert */}
      {message && (
        <div
          className={`p-3 rounded-md text-xs font-medium flex items-center justify-between border ${
            message.type === "success"
              ? "bg-primary-soft text-primary border-primary/30"
              : "bg-danger-bg text-danger-text border-danger-border"
          }`}
        >
          <span>{message.text}</span>
          <button
            onClick={() => setMessage(null)}
            className="p-1 hover:opacity-75 focus:outline-none"
            aria-label="Dismiss alert"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Month Navigator Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 bg-white p-3 rounded-md border border-border">
        <div className="flex items-center space-x-2">
          <Button
            variant="quiet"
            size="sm"
            onClick={handlePrevMonth}
            aria-label="Previous month"
            className="h-9 w-9 p-0 flex items-center justify-center border border-border"
          >
            <ChevronLeft className="w-5 h-5 text-text-muted" />
          </Button>
          <div className="px-3 py-1 font-semibold text-text-main text-sm min-w-[170px] text-center bg-background border border-border rounded">
            {formatMonthTitle(selectedMonth)}
          </div>
          <Button
            variant="quiet"
            size="sm"
            onClick={handleNextMonth}
            aria-label="Next month"
            className="h-9 w-9 p-0 flex items-center justify-center border border-border"
          >
            <ChevronRight className="w-5 h-5 text-text-muted" />
          </Button>
        </div>

        {/* Past 2 Months Short Summary */}
        {pastMonthsSummary.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="text-text-muted font-medium hidden lg:inline">Past 2 months:</span>
            {pastMonthsSummary.map((pm) => (
              <button
                key={pm.month}
                type="button"
                onClick={() => setSelectedMonth(pm.month)}
                title={`View ${pm.label}`}
                className="px-2.5 py-1 rounded-md bg-background hover:bg-primary-soft/60 border border-border flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span className="font-semibold text-text-main">{pm.label}:</span>
                <span className="font-semibold text-primary tabular-nums">
                  {formatLKR(pm.collected)}
                </span>
                <span className="text-text-muted tabular-nums">
                  / {formatLKR(pm.expected)}
                </span>
                <span
                  className={`px-1.5 py-0.2 rounded-full font-semibold tabular-nums ${
                    pm.pct >= 80
                      ? "bg-primary-soft text-primary"
                      : pm.pct > 0
                      ? "bg-warning-bg text-warning-text"
                      : "bg-background text-text-muted"
                  }`}
                >
                  {pm.pct}%
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center space-x-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => fetchMonthlyFees(true)}
            disabled={refreshing}
            title="Re-check enrollments & refresh fee records for this month"
            className="text-xs h-9 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Syncing..." : "Sync Fees"}
          </Button>
        </div>
      </div>

      {/* Financial Summary: 3 Clean Key Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card
          onClick={() => {
            setStatusFilter("paid");
            setActiveTab("grouped");
          }}
          className="p-3.5 border-primary/30 bg-primary-soft/30 cursor-pointer hover:border-primary transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-primary font-semibold">Collected</span>
            <span className="text-[11px] font-medium text-primary bg-white/80 px-2 py-0.5 rounded-full border border-primary/30">
              {monthlySummary.paidCount} paid
            </span>
          </div>
          {loading ? (
            <Skeleton className="h-6 w-28 mt-1.5" />
          ) : (
            <div className="text-xl font-bold text-primary mt-1 tabular-nums">
              {formatLKR(monthlySummary.totalCollected)}
            </div>
          )}
        </Card>

        <Card
          onClick={() => {
            setStatusFilter("unpaid");
            setActiveTab("grouped");
          }}
          className="p-3.5 border-danger-border bg-danger-bg/30 cursor-pointer hover:border-danger-text transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-danger-text font-semibold">Pending</span>
            <span className="text-[11px] font-medium text-danger-text bg-white/80 px-2 py-0.5 rounded-full border border-danger-border">
              {monthlySummary.unpaidCount} unpaid
            </span>
          </div>
          {loading ? (
            <Skeleton className="h-6 w-28 mt-1.5" />
          ) : (
            <div className="text-xl font-bold text-danger-text mt-1 tabular-nums">
              {formatLKR(monthlySummary.totalUnpaid)}
            </div>
          )}
        </Card>

        <Card
          onClick={() => setActiveTab("classes")}
          className="p-3.5 border-border bg-white cursor-pointer hover:border-primary transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-text-muted font-semibold">Expected Total</span>
            <span className="text-[11px] font-medium text-primary bg-primary-soft px-2 py-0.5 rounded-full">
              {monthlySummary.totalExpected > 0
                ? `${Math.round((monthlySummary.totalCollected / monthlySummary.totalExpected) * 100)}%`
                : "0%"}{" "}
              collected
            </span>
          </div>
          {loading ? (
            <Skeleton className="h-6 w-28 mt-1.5" />
          ) : (
            <div className="text-xl font-bold text-text-main mt-1 tabular-nums">
              {formatLKR(monthlySummary.totalExpected)}
            </div>
          )}
          <div className="text-[11px] text-text-muted mt-0.5">
            {monthlySummary.totalCount} records • Teacher share: {formatLKR(monthlySummary.totalTeacherShare)}
          </div>
        </Card>
      </div>

      {/* 4 Distinct, Easy-to-Understand Tabs */}
      <div className="flex border-b border-border space-x-1 overflow-x-auto text-xs font-medium">
        <button
          onClick={() => setActiveTab("grouped")}
          className={`py-2.5 px-3.5 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "grouped"
              ? "border-primary text-primary font-bold"
              : "border-transparent text-text-muted hover:text-text-main"
          }`}
        >
          <CreditCard className="w-4 h-4" />
          Fee Desk
          {monthlySummary.unpaidCount > 0 && (
            <span className="text-[10px] font-bold bg-danger-bg text-danger-text px-1.5 py-0.2 rounded-full border border-danger-border">
              {monthlySummary.unpaidCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("classes")}
          className={`py-2.5 px-3.5 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "classes"
              ? "border-primary text-primary font-bold"
              : "border-transparent text-text-muted hover:text-text-main"
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          By Class Summary
          {classSummaryRows.length > 0 && (
            <span className="text-[10px] font-semibold bg-background text-text-muted px-1.5 py-0.2 rounded-full border border-border">
              {classSummaryRows.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("pending")}
          className={`py-2.5 px-3.5 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "pending"
              ? "border-primary text-primary font-bold"
              : "border-transparent text-text-muted hover:text-text-main"
          }`}
        >
          <AlertTriangle className="w-4 h-4 text-warning-text" />
          Arrears &amp; Calls
        </button>

        <button
          onClick={() => setActiveTab("admission")}
          className={`py-2.5 px-3.5 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "admission"
              ? "border-primary text-primary font-bold"
              : "border-transparent text-text-muted hover:text-text-main"
          }`}
        >
          <UserCheck className="w-4 h-4" />
          Admission Fees
          {admissionSummary.unpaidCount > 0 && (
            <span className="text-[10px] font-bold bg-danger-bg text-danger-text px-1.5 py-0.2 rounded-full border border-danger-border">
              {admissionSummary.unpaidCount}
            </span>
          )}
        </button>
      </div>

      {/* Search & Filter Bar */}
      {(activeTab === "grouped" || activeTab === "classes" || activeTab === "admission") && (
        <div className="flex flex-col sm:flex-row gap-2">
          {activeTab !== "classes" && (
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-text-muted absolute left-3 top-3" />
              <Input
                placeholder="Search student, class, or receipt no..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="text-xs h-9 pl-8"
              />
            </div>
          )}

          {activeTab === "grouped" && (
            <div className="sm:w-36">
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as "all" | "unpaid" | "paid")}
                className="text-xs h-9"
              >
                <option value="unpaid">Unpaid Only</option>
                <option value="paid">Paid Only</option>
                <option value="all">All Students</option>
              </Select>
            </div>
          )}

          <div className="sm:w-40">
            <Select
              value={selectedGrade}
              onChange={(e) => {
                const nextGrade = e.target.value;
                setSelectedGrade(nextGrade);
                if (nextGrade !== "all" && selectedClass !== "all") {
                  const cls = classesList.find((c) => c.id === selectedClass);
                  if (cls && cls.grade !== nextGrade) {
                    setSelectedClass("all");
                  }
                }
              }}
              className="text-xs h-9"
            >
              <option value="all">All Grades</option>
              {gradesList.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </Select>
          </div>

          {activeTab === "grouped" && (
            <div className="sm:w-48">
              <Select
                value={selectedClass}
                onChange={(e) => {
                  const nextClassId = e.target.value;
                  setSelectedClass(nextClassId);
                  if (nextClassId !== "all") {
                    const cls = classesList.find((c) => c.id === nextClassId);
                    if (cls?.grade) {
                      setSelectedGrade(cls.grade);
                    }
                  }
                }}
                className="text-xs h-9"
              >
                <option value="all">
                  {selectedGrade === "all" ? "All Classes" : `All ${selectedGrade} Classes`}
                </option>
                {classesList
                  .filter((c) => selectedGrade === "all" || c.grade === selectedGrade)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </Select>
            </div>
          )}
        </div>
      )}

      {/* VIEW 1: FEE DESK (1 Row per Student — Unpaid / Paid / All) */}
      {activeTab === "grouped" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-text-muted px-1">
            <span>
              Click <strong>Collect</strong> on any student to record full, class-selected, or split payment.
            </span>
            <span className="font-semibold text-text-main">
              {groupedStudents.length} student{groupedStudents.length === 1 ? "" : "s"} shown
            </span>
          </div>

          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-20 w-full rounded-md" />
              <Skeleton className="h-20 w-full rounded-md" />
              <Skeleton className="h-20 w-full rounded-md" />
            </div>
          ) : monthlyError ? (
            <ErrorState
              title="Could not load fee records"
              message={monthlyError}
              onRetry={() => fetchMonthlyFees()}
            />
          ) : groupedStudents.length === 0 ? (
            <EmptyState
              title={statusFilter === "unpaid" ? "All student fees collected!" : "No matching students"}
              description={
                statusFilter === "unpaid"
                  ? `There are no unpaid student fees for ${formatMonthTitle(selectedMonth)}.`
                  : "Try changing your search or filter selection."
              }
              icon={<CheckCircle2 className="w-8 h-8 text-primary" strokeWidth={1.5} />}
            />
          ) : (
            <div className="flex flex-col gap-3">
              {/* Clean Desktop Table */}
              <div className="hidden md:block bg-white border border-border rounded-[6px] overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-background border-b border-border text-text-muted">
                    <tr>
                      <th className="py-2.5 px-3.5 font-semibold">Student</th>
                      <th className="py-2.5 px-3.5 font-semibold">Classes</th>
                      <th className="py-2.5 px-3.5 font-semibold text-right">Paid</th>
                      <th className="py-2.5 px-3.5 font-semibold text-right">Balance Due</th>
                      <th className="py-2.5 px-3.5 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {groupedStudents
                      .slice((groupedPage - 1) * groupedPageSize, groupedPage * groupedPageSize)
                      .map((grp) => (
                        <tr
                          key={grp.studentId}
                          onClick={() => handleOpenStudentSheet(grp)}
                          className="hover:bg-background transition-colors cursor-pointer"
                        >
                          <td className="py-3 px-3.5">
                            <div className="font-semibold text-sm text-text-main">
                              {grp.studentName}
                            </div>
                            <div className="text-[11px] text-text-muted">
                              {grp.grade || "—"} {grp.school ? `• ${grp.school}` : ""}
                            </div>
                          </td>
                          <td className="py-3 px-3.5">
                            <div className="flex flex-wrap gap-1.5">
                              {grp.fees.map((fee) => {
                                const isPaid = fee.status === "paid";
                                const prevPaid = Math.max(0, fee.paidAmount || 0);
                                return (
                                  <span
                                    key={fee.id}
                                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] ${
                                      isPaid
                                        ? "bg-primary-soft/60 border-primary/30 text-primary"
                                        : prevPaid > 0
                                        ? "bg-warning-bg border-warning-border text-warning-text"
                                        : "bg-background border-border text-text-main"
                                    }`}
                                  >
                                    <ClassBadge name={fee.className} size="xs" />
                                    <span className="tabular-nums">
                                      {isPaid
                                        ? "Paid"
                                        : prevPaid > 0
                                        ? `${formatLKR(prevPaid)}/${formatLKR(fee.amount)}`
                                        : formatLKR(fee.amount)}
                                    </span>
                                  </span>
                                );
                              })}
                            </div>
                          </td>
                          <td className="py-3 px-3.5 text-right font-semibold text-primary tabular-nums">
                            {formatLKR(grp.totalPaid)}
                          </td>
                          <td className="py-3 px-3.5 text-right">
                            <div
                              className={`font-bold text-sm tabular-nums ${
                                grp.totalDue > 0 ? "text-danger-text" : "text-primary"
                              }`}
                            >
                              {grp.totalDue > 0 ? formatLKR(grp.totalDue) : "Settled"}
                            </div>
                            <div className="text-[11px] text-text-muted">
                              {grp.paidCount}/{grp.fees.length} paid
                            </div>
                          </td>
                          <td className="py-3 px-3.5 text-right">
                            <Button
                              type="button"
                              variant={grp.totalDue > 0 ? "primary" : "secondary"}
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenStudentSheet(grp);
                              }}
                              className={`h-8 px-3 text-xs ${
                                grp.totalDue > 0 ? "bg-primary text-on-primary" : ""
                              }`}
                            >
                              {grp.totalDue > 0 ? "Collect" : "Receipts"}
                            </Button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              {/* Clean Mobile Cards (<768px) */}
              <div className="grid grid-cols-1 gap-2.5 md:hidden">
                {groupedStudents
                  .slice((groupedPage - 1) * groupedPageSize, groupedPage * groupedPageSize)
                  .map((grp) => (
                    <div
                      key={grp.studentId}
                      onClick={() => handleOpenStudentSheet(grp)}
                      className="p-3.5 bg-white border border-border hover:border-primary rounded-md cursor-pointer transition-colors space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-sm text-text-main">
                            {grp.studentName}
                          </div>
                          <div className="text-[11px] text-text-muted">
                            {grp.grade || "—"} {grp.school ? `• ${grp.school}` : ""}
                          </div>
                        </div>
                        <div className="text-right">
                          <div
                            className={`text-sm font-bold tabular-nums ${
                              grp.totalDue > 0 ? "text-danger-text" : "text-primary"
                            }`}
                          >
                            {grp.totalDue > 0 ? formatLKR(grp.totalDue) : "Settled"}
                          </div>
                          <div className="text-[11px] text-text-muted">
                            {grp.paidCount}/{grp.fees.length} paid
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
                        <div className="flex flex-wrap gap-1">
                          {grp.fees.map((fee) => (
                            <ClassBadge key={fee.id} name={fee.className} size="xs" />
                          ))}
                        </div>
                        <Button
                          type="button"
                          variant={grp.totalDue > 0 ? "primary" : "secondary"}
                          size="sm"
                          className={`h-7 px-3 text-xs shrink-0 ${
                            grp.totalDue > 0 ? "bg-primary text-on-primary" : ""
                          }`}
                        >
                          {grp.totalDue > 0 ? "Collect" : "Receipts"}
                        </Button>
                      </div>
                    </div>
                  ))}
              </div>

              <Pagination
                currentPage={groupedPage}
                totalItems={groupedStudents.length}
                pageSize={groupedPageSize}
                onPageChange={setGroupedPage}
                pageSizeOptions={[25, 50, 100]}
                onPageSizeChange={setGroupedPageSize}
                itemLabel="students"
              />
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: BY CLASS SUMMARY (Paid / Unpaid counts & amounts per class) */}
      {activeTab === "classes" && (
        <div className="space-y-3">
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-16 w-full rounded-md" />
              <Skeleton className="h-16 w-full rounded-md" />
            </div>
          ) : monthlyError ? (
            <ErrorState
              title="Could not load class fee summary"
              message={monthlyError}
              onRetry={() => fetchMonthlyFees()}
            />
          ) : classSummaryRows.length === 0 ? (
            <EmptyState
              title="No class fee records"
              description={`No class fees found for ${formatMonthTitle(selectedMonth)}.`}
              icon={<BarChart3 className="w-8 h-8 text-text-muted" strokeWidth={1.5} />}
            />
          ) : (
            <>
              {/* Desktop Class Summary Table */}
              <div className="hidden md:block bg-white border border-border rounded-[6px] overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-background border-b border-border text-text-muted">
                    <tr>
                      <th className="py-2.5 px-3.5 font-semibold">Class</th>
                      <th className="py-2.5 px-3.5 font-semibold text-center">Students</th>
                      <th className="py-2.5 px-3.5 font-semibold text-center">Paid</th>
                      <th className="py-2.5 px-3.5 font-semibold text-center">Unpaid</th>
                      <th className="py-2.5 px-3.5 font-semibold text-right">Collected / Expected</th>
                      <th className="py-2.5 px-3.5 font-semibold w-36">Progress</th>
                      <th className="py-2.5 px-3.5 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {classSummaryRows.map((row) => {
                      const pct =
                        row.expectedAmount > 0
                          ? Math.round((row.collectedAmount / row.expectedAmount) * 100)
                          : 0;
                      return (
                        <tr key={row.classId} className="hover:bg-background transition-colors">
                          <td className="py-3 px-3.5">
                            <div className="flex items-center gap-2">
                              <ClassBadge name={row.className} size="xs" />
                              <span className="font-semibold text-text-main">{row.className}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3.5 text-center font-semibold text-text-main tabular-nums">
                            {row.totalStudents}
                          </td>
                          <td className="py-3 px-3.5 text-center">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-primary-soft text-primary font-semibold tabular-nums">
                              {row.paidCount} paid
                            </span>
                          </td>
                          <td className="py-3 px-3.5 text-center">
                            {row.unpaidCount > 0 ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-danger-bg text-danger-text font-semibold tabular-nums">
                                {row.unpaidCount} unpaid
                                {row.partialCount > 0 ? ` (${row.partialCount} partial)` : ""}
                              </span>
                            ) : (
                              <span className="text-primary font-medium">All Paid</span>
                            )}
                          </td>
                          <td className="py-3 px-3.5 text-right tabular-nums">
                            <div className="font-bold text-primary">
                              {formatLKR(row.collectedAmount)}
                            </div>
                            <div className="text-[11px] text-text-muted">
                              of {formatLKR(row.expectedAmount)}
                            </div>
                          </td>
                          <td className="py-3 px-3.5">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 bg-background rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-primary rounded-full transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-[11px] font-semibold text-text-main tabular-nums w-8 text-right">
                                {pct}%
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3.5 text-right">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setSelectedClass(row.classId);
                                setStatusFilter(row.unpaidCount > 0 ? "unpaid" : "all");
                                setActiveTab("grouped");
                              }}
                              className="h-7 px-2.5 text-xs"
                            >
                              {row.unpaidCount > 0 ? `View Unpaid (${row.unpaidCount})` : "View All"}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Class Summary Cards */}
              <div className="grid grid-cols-1 gap-2.5 md:hidden">
                {classSummaryRows.map((row) => {
                  const pct =
                    row.expectedAmount > 0
                      ? Math.round((row.collectedAmount / row.expectedAmount) * 100)
                      : 0;
                  return (
                    <Card key={row.classId} className="p-3.5 bg-white border-border space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <ClassBadge name={row.className} size="xs" />
                        <span className="text-[11px] font-semibold text-text-muted">
                          {row.totalStudents} students
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-primary-soft text-primary font-semibold">
                          {row.paidCount} paid
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-danger-bg text-danger-text font-semibold">
                          {row.unpaidCount} unpaid
                        </span>
                        <span className="ml-auto font-bold text-text-main tabular-nums">
                          {pct}%
                        </span>
                      </div>

                      <div className="h-2 bg-background rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-text-muted">
                          <strong className="text-primary">{formatLKR(row.collectedAmount)}</strong> / {formatLKR(row.expectedAmount)}
                        </span>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setSelectedClass(row.classId);
                            setStatusFilter(row.unpaidCount > 0 ? "unpaid" : "all");
                            setActiveTab("grouped");
                          }}
                          className="h-7 px-2.5 text-xs"
                        >
                          View
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* VIEW 2: PENDING ARREARS VIEW (Current & Earlier Months with Tap-to-Call) */}
      {activeTab === "pending" && (
        <div className="space-y-4">
          <div className="bg-background p-3 rounded-md border border-border text-xs text-text-muted flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <strong className="text-text-main">Arrears Recovery View:</strong> Showing all unpaid student fees for{" "}
              <strong>{formatMonthTitle(selectedMonth)} and earlier</strong>.
            </div>
            <div className="font-bold text-danger-text">
              Total Pending Tuition: {formatLKR(pendingData.totalPendingTuition)}
            </div>
          </div>

          {loadingPending ? (
            <div className="space-y-2">
              <Skeleton className="h-20 w-full rounded-md" />
              <Skeleton className="h-20 w-full rounded-md" />
            </div>
          ) : pendingError ? (
            <ErrorState
              title="Could not load pending arrears"
              message={pendingError}
              onRetry={() => fetchPendingData()}
            />
          ) : pendingData.pendingStudents.length === 0 ? (
            <EmptyState
              title="No pending arrears"
              description={`No outstanding student tuition fees found for ${formatMonthTitle(selectedMonth)} or earlier.`}
              icon={<CheckCircle2 className="w-8 h-8 text-primary" strokeWidth={1.5} />}
            />
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {pendingData.pendingStudents
                  .slice((arrearsPage - 1) * arrearsPageSize, arrearsPage * arrearsPageSize)
                  .map((s) => (
                  <Card
                    key={s.studentId}
                    className="p-3.5 bg-white border-border hover:border-danger-text/40 transition-colors"
                  >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-text-main">{s.studentName}</span>
                        <span className="text-[11px] bg-background border border-border px-1.5 py-0.5 rounded text-text-muted">
                          {s.grade}
                        </span>
                      </div>

                      <div className="text-xs text-text-muted flex flex-wrap items-center gap-x-2">
                        <span>Guardian: <strong className="text-text-main">{s.guardianName}</strong></span>
                        {s.guardianPhone && (
                          <a
                            href={`tel:${s.guardianPhone}`}
                            className="inline-flex items-center gap-1 font-semibold text-primary bg-primary-soft px-2 py-0.5 rounded border border-primary/30 hover:bg-primary-soft-hover transition-colors"
                          >
                            <Phone className="w-3 h-3" />
                            {s.guardianPhone} (Tap to Call)
                          </a>
                        )}
                      </div>

                      {/* Arrears Breakdown */}
                      <div className="text-[11px] text-text-muted pt-1 flex flex-wrap gap-1.5">
                        {s.unpaidFees.map((u: any) => (
                          <span
                            key={u.id}
                            className="bg-danger-bg text-danger-text px-2 py-0.5 rounded border border-danger-border"
                          >
                            {u.month}: {u.className} ({formatLKR(u.amount)})
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="text-right sm:border-l sm:border-border sm:pl-4">
                      <div className="text-xs text-text-muted">Total Arrears</div>
                      <div className="text-base font-bold text-danger-text tabular-nums mt-0.5">
                        {formatLKR(s.totalPendingAmount)}
                      </div>
                    </div>
                  </div>
                </Card>
                ))}
              </div>
              <Pagination
                currentPage={arrearsPage}
                totalItems={pendingData.pendingStudents.length}
                pageSize={arrearsPageSize}
                onPageChange={setArrearsPage}
                pageSizeOptions={[25, 50, 100]}
                onPageSizeChange={setArrearsPageSize}
                itemLabel="students in arrears"
              />
            </div>
          )}

          {/* Unpaid Admission Fees Section (Mandated in Prompt) */}
          <div className="pt-4 border-t border-border space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-text-main flex items-center gap-2">
                <FileText className="w-4 h-4 text-warning-text" />
                Unpaid Admission Fees (Separate List)
              </h3>
              <span className="text-xs font-semibold text-danger-text">
                Total: {formatLKR(pendingData.totalUnpaidAdmissionAmount)}
              </span>
            </div>

            {pendingData.unpaidAdmissionStudents.length === 0 ? (
              <p className="text-xs text-text-muted">No unpaid admission fees recorded.</p>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {pendingData.unpaidAdmissionStudents
                    .slice((unpaidAdmPage - 1) * unpaidAdmPageSize, unpaidAdmPage * unpaidAdmPageSize)
                    .map((adm) => (
                    <div
                      key={adm.studentId}
                      className="p-3 bg-white border border-border rounded flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-semibold text-text-main">{adm.studentName}</div>
                        <div className="text-[11px] text-text-muted mt-0.5">
                          Guardian: {adm.guardianName}{" "}
                          {adm.guardianPhone && (
                            <a
                              href={`tel:${adm.guardianPhone}`}
                              className="text-primary hover:underline ml-1 font-medium"
                            >
                              ({adm.guardianPhone})
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-danger-text">{formatLKR(adm.amount)}</div>
                        <StatusChip status="unpaid" className="text-[10px] mt-0.5" />
                      </div>
                    </div>
                  ))}
                </div>
                <Pagination
                  currentPage={unpaidAdmPage}
                  totalItems={pendingData.unpaidAdmissionStudents.length}
                  pageSize={unpaidAdmPageSize}
                  onPageChange={setUnpaidAdmPage}
                  pageSizeOptions={[20, 40, 60]}
                  onPageSizeChange={setUnpaidAdmPageSize}
                  itemLabel="unpaid admissions"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 4: ADMISSION FEES VIEW */}
      {activeTab === "admission" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Card className="p-3 border-primary/30 bg-primary-soft/30">
              <div className="text-xs text-primary font-medium">Admission Collected</div>
              <div className="text-lg font-bold text-primary mt-1">
                {formatLKR(admissionSummary.totalCollected)}
              </div>
              <div className="text-[11px] text-primary mt-0.5">
                {admissionSummary.paidCount} students paid
              </div>
            </Card>

            <Card className="p-3 border-danger-border bg-danger-bg/30">
              <div className="text-xs text-danger-text font-medium">Unpaid Admissions</div>
              <div className="text-lg font-bold text-danger-text mt-1">
                {admissionSummary.unpaidCount}
              </div>
              <div className="text-[11px] text-danger-text mt-0.5">Pending collection</div>
            </Card>

            <Card className="p-3 border-border bg-white">
              <div className="text-xs text-text-muted font-medium">Exempt / Not Applicable</div>
              <div className="text-lg font-bold text-text-main mt-1">
                {admissionSummary.notApplicableCount}
              </div>
              <div className="text-[11px] text-text-muted mt-0.5">Existing students</div>
            </Card>

            <Card className="p-3 border-border bg-white">
              <div className="text-xs text-text-muted font-medium">Total Registered</div>
              <div className="text-lg font-bold text-text-main mt-1">
                {admissionSummary.totalCount}
              </div>
              <div className="text-[11px] text-text-muted mt-0.5">Permanent students</div>
            </Card>
          </div>

          <div className="space-y-3">
            {admissionError ? (
              <ErrorState
                title="Could not load admission fees"
                message={admissionError}
                onRetry={() => fetchAdmissionFees()}
              />
            ) : filteredAdmissionStudents.length === 0 ? (
              <EmptyState
                title="No students found"
                description="No student admission records match your current filter."
                icon={<UserCheck className="w-8 h-8 text-text-muted" strokeWidth={1.5} />}
              />
            ) : (
            <div className="space-y-2">
              {filteredAdmissionStudents
                .slice((admissionPage - 1) * admissionPageSize, admissionPage * admissionPageSize)
                .map((s) => {
                const adm = s.admissionFee;
                const isPaid = adm?.status === "paid";
                return (
                  <Card
                    key={s.id}
                    className="p-3.5 bg-white border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-text-main">{s.name}</span>
                        <StatusChip status={adm?.status || "unpaid"} />
                        <span className="text-[11px] text-text-muted">{s.grade}</span>
                      </div>

                      <div className="text-xs text-text-muted">
                        Guardian: {s.guardianName}{" "}
                        {s.guardianPhone && (
                          <a
                            href={`tel:${s.guardianPhone}`}
                            className="text-primary hover:underline ml-1 font-medium"
                          >
                            ({s.guardianPhone})
                          </a>
                        )}
                      </div>

                      {isPaid && adm?.receiptNo && (
                        <div className="text-[11px] text-primary flex items-center gap-2">
                          <span className="font-mono bg-primary-soft px-1.5 py-0.5 rounded border border-primary/30">
                            {adm.receiptNo}
                          </span>
                          <span>Paid on {adm.paidDate}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 pt-1 sm:pt-0">
                      <div className="text-right">
                        <div className="font-bold text-sm text-text-main">
                          {formatLKR(isPaid ? adm.amount : adm?.amount || 2500)}
                        </div>
                        <div className="text-[11px] text-text-muted">Admission Fee</div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Button
                          variant={isPaid ? "quiet" : "primary"}
                          size="sm"
                          onClick={() => handleOpenAdmissionModal(s)}
                          className="h-8 px-3 text-xs"
                        >
                          {isPaid ? "Edit" : "Mark Paid"}
                        </Button>
                        {isPaid && adm?.receiptNo && (
                          <a
                            href={`/api/owner/fees/receipt/${adm.receiptNo}/pdf`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-8 px-2 text-xs flex items-center gap-1 border border-primary/30 bg-primary-soft text-primary rounded font-medium hover:bg-primary-soft-hover transition-colors"
                          >
                            <Download className="w-3 h-3" />
                            PDF
                          </a>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
            )}

            <Pagination
              currentPage={admissionPage}
              totalItems={filteredAdmissionStudents.length}
              pageSize={admissionPageSize}
              onPageChange={setAdmissionPage}
              pageSizeOptions={[25, 50, 100]}
              onPageSizeChange={setAdmissionPageSize}
              itemLabel="students"
            />
          </div>
        </div>
      )}

      {/* BOTTOM SHEET: Student Fees & Mark All Paid (Mandated in Prompt) */}
      <BottomSheet
        open={!!selectedStudentSheet}
        onClose={() => setSelectedStudentSheet(null)}
        title={selectedStudentSheet ? `${selectedStudentSheet.studentName} — Class Fees` : "Student Fees"}
      >
        {selectedStudentSheet && (
          <div className="space-y-4 text-xs pb-4">
            <div className="bg-background p-3 rounded border border-border flex items-center justify-between gap-3 flex-wrap">
              <div className="space-y-1">
                <div className="font-semibold text-sm text-text-main">
                  {selectedStudentSheet.studentName} ({selectedStudentSheet.grade || "Grade 10"})
                </div>
                <div className="text-text-muted">
                  Billing Month: <strong>{formatMonthTitle(selectedMonth)}</strong>
                </div>
              </div>
              {selectedStudentSheet.fees.some(
                (f) => f.status === "paid" || (f.paidAmount || 0) > 0
              ) && (
                <a
                  href={`/api/owner/fees/receipt/student/pdf?studentId=${encodeURIComponent(
                    selectedStudentSheet.studentId
                  )}&month=${encodeURIComponent(selectedMonth)}&yearId=${encodeURIComponent(
                    initialYearId
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3.5 text-xs inline-flex items-center gap-1.5 rounded-[6px] bg-primary text-on-primary font-medium hover:bg-primary-hover transition-colors shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Receipt (PDF)</span>
                </a>
              )}
            </div>

            {/* Payment Method, Date & Split Tool */}
            <div className="p-3 bg-white border border-border rounded space-y-3">
              <div className="font-semibold text-text-main">Payment Details &amp; Split</div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-text-muted mb-1">Method</label>
                  <Select
                    value={selectedPaymentMethod}
                    onChange={(e) => setSelectedPaymentMethod(e.target.value as PaymentMethod)}
                    className="h-9 text-xs"
                  >
                    <option value="cash">Cash Payment</option>
                    <option value="bank">Bank Transfer</option>
                  </Select>
                </div>
                <div>
                  <label className="block text-text-muted mb-1">Payment Date</label>
                  <Input
                    type="date"
                    value={selectedPaymentDate}
                    onChange={(e) => setSelectedPaymentDate(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              {selectedStudentSheet.fees.some((f) => f.status !== "paid") && (
                <div className="pt-2 border-t border-border/70 space-y-2.5">
                  <label className="flex items-center gap-2 text-xs font-medium text-text-main cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isPartialMode}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setIsPartialMode(checked);
                        if (!checked) {
                          // Reset all checked classes back to full remaining amount
                          const resetAmounts: Record<string, string> = {};
                          for (const f of selectedStudentSheet.fees) {
                            const rem = Math.max(0, (f.amount || 0) - (f.paidAmount || 0));
                            resetAmounts[f.id] = selectedFeeIds.has(f.id) ? String(rem) : "0";
                          }
                          setPayAmounts(resetAmounts);
                        }
                      }}
                      className="h-4 w-4 accent-primary cursor-pointer"
                    />
                    <span>Partial / Custom Split Payment</span>
                  </label>

                  {isPartialMode && (
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min="0"
                        step="100"
                        placeholder="e.g. 2000"
                        value={customTotalInput}
                        onChange={(e) => setCustomTotalInput(e.target.value)}
                        className="h-[44px] text-xs font-semibold flex-1"
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={handleApplySplitEqually}
                        className="h-[44px] px-3.5 text-xs shrink-0"
                      >
                        Split Equally
                      </Button>
                    </div>
                  )}

                  {(() => {
                    const totalRemaining = selectedStudentSheet.fees
                      .filter((f) => f.status !== "paid")
                      .reduce(
                        (acc, f) =>
                          acc + Math.max(0, (f.amount || 0) - (f.paidAmount || 0)),
                        0
                      );
                    const payingNow = selectedStudentSheet.fees
                      .filter((f) => f.status !== "paid" && selectedFeeIds.has(f.id))
                      .reduce((acc, f) => {
                        const rem = Math.max(0, (f.amount || 0) - (f.paidAmount || 0));
                        const v = Math.round(parseFloat(payAmounts[f.id] || "0"));
                        return acc + (isNaN(v) || v <= 0 ? 0 : Math.min(rem, v));
                      }, 0);
                    const balanceAfter = Math.max(0, totalRemaining - payingNow);

                    return (
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between text-[11px] bg-background px-2.5 py-1.5 rounded border border-border">
                          <span>
                            Paying Now:{" "}
                            <strong className="text-primary">{formatLKR(payingNow)}</strong>
                          </span>
                          <span>
                            Balance Left:{" "}
                            <strong className={balanceAfter > 0 ? "text-danger-text" : "text-primary"}>
                              {formatLKR(balanceAfter)}
                            </strong>
                          </span>
                        </div>

                        <Button
                          variant="primary"
                          size="sm"
                          onClick={handleCollectSelectedOrSplit}
                          disabled={submittingAction || payingNow <= 0}
                          className="w-full h-10 text-xs bg-primary text-on-primary hover:bg-primary-hover flex items-center justify-center gap-2"
                        >
                          <CheckCheck className="w-4 h-4" />
                          {submittingAction
                            ? "Processing..."
                            : `Collect Payment (${formatLKR(payingNow)})`}
                        </Button>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>

            {/* Class Fees breakdown with Checkboxes & Per-Class Pay Input */}
            <div className="space-y-2">
              <div className="font-semibold text-text-main">
                Select Classes &amp; Amounts
              </div>
              {selectedStudentSheet.fees.map((fee) => {
                const isPaid = fee.status === "paid";
                const prevPaid = Math.max(0, fee.paidAmount || 0);
                const remaining = Math.max(0, (fee.amount || 0) - prevPaid);
                const isChecked = selectedFeeIds.has(fee.id);

                return (
                  <div
                    key={fee.id}
                    className={`p-3 bg-white border rounded flex flex-col gap-2 transition-colors ${
                      !isPaid && isChecked ? "border-primary/60" : "border-border"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        {!isPaid && (
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleFeeCheck(fee)}
                            aria-label={`Select ${fee.className}`}
                            className="mt-0.5 h-4 w-4 accent-primary cursor-pointer"
                          />
                        )}
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <ClassBadge name={fee.className} size="xs" />
                            <span className="font-semibold text-text-main text-xs">
                              {fee.className}
                            </span>
                          </div>
                          <div className="text-[11px] text-text-muted mt-0.5">
                            Total: {formatLKR(fee.amount)}
                            {prevPaid > 0 && !isPaid && (
                              <span className="text-primary font-medium ml-1.5">
                                • Paid {formatLKR(prevPaid)} (Due: {formatLKR(remaining)})
                              </span>
                            )}
                            {fee.note && (
                              <span className="text-warning-text ml-1">({fee.note})</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-bold text-sm text-text-main">
                          {isPaid ? formatLKR(fee.amount) : formatLKR(remaining)}
                        </div>
                        <StatusChip status={fee.status} className="mt-0.5" />
                      </div>
                    </div>

                    {!isPaid && isChecked && isPartialMode && (
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
                        <label className="text-[11px] text-text-muted">Pay now (LKR):</label>
                        <Input
                          type="number"
                          min="0"
                          max={remaining}
                          step="50"
                          value={payAmounts[fee.id] ?? String(remaining)}
                          onChange={(e) =>
                            setPayAmounts((prev) => ({ ...prev, [fee.id]: e.target.value }))
                          }
                          className="h-9 w-28 text-xs font-semibold text-right tabular-nums"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
                      {!isPaid ? (
                        <>
                          <Button
                            variant="quiet"
                            size="sm"
                            onClick={() => handleOpenAdjustFee(fee)}
                            className="h-8 px-2 text-xs border border-border"
                          >
                            <Edit2 className="w-3 h-3 mr-1" />
                            Adjust
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleMarkSingleFeePaid(fee.id)}
                            disabled={submittingAction}
                            className="h-8 px-3 text-xs bg-primary text-on-primary"
                          >
                            Mark Paid
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="quiet"
                          size="sm"
                          onClick={() => handleRevertUnpaid(fee)}
                          className="h-8 px-2 text-[11px] text-danger-text"
                        >
                          Revert
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </BottomSheet>

      {/* MODAL: Adjust Mid-Month Joiner Fee (Requires Note) */}
      {adjustFeeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-lg border border-border max-w-md w-full p-5 space-y-4 shadow-lg">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="font-semibold text-base text-text-main">Adjust Mid-Month Fee</h3>
                <p className="text-xs text-text-muted mt-0.5">
                  {adjustFeeModal.studentName} — {adjustFeeModal.className || "Class"}
                </p>
              </div>
              <button
                onClick={() => setAdjustFeeModal(null)}
                className="p-1 text-text-muted hover:text-text-main"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {adjustError && (
              <div className="p-2.5 bg-danger-bg text-danger-text border border-danger-border rounded text-xs flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{adjustError}</span>
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-text-main mb-1">
                  Adjusted Fee Amount (LKR) <span className="text-danger-text">*</span>
                </label>
                <Input
                  type="number"
                  min="0"
                  step="100"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="h-9 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block font-medium text-text-main mb-1">
                  Adjusted Teacher Share (LKR) <span className="text-danger-text">*</span>
                </label>
                <Input
                  type="number"
                  min="0"
                  step="100"
                  value={editTeacherShare}
                  onChange={(e) => setEditTeacherShare(e.target.value)}
                  className="h-9 text-xs font-semibold"
                />
                <p className="text-[11px] text-text-muted mt-1">
                  Teacher share cannot exceed the total monthly fee.
                </p>
              </div>

              <div>
                <label className="block font-medium text-text-main mb-1">
                  Reason / Short Note <span className="text-danger-text">*</span>
                </label>
                <Input
                  placeholder="e.g. Joined on 15th Nov, prorated 50%"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="h-9 text-xs"
                />
                <p className="text-[11px] text-text-muted mt-1">
                  A short note is required whenever adjusting a fee record.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-border">
              <Button
                variant="quiet"
                size="sm"
                onClick={() => setAdjustFeeModal(null)}
                className="h-9 px-3"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSaveAdjustFee}
                disabled={submittingAdjust}
                className="h-9 px-4 bg-primary text-on-primary"
              >
                {submittingAdjust ? "Saving..." : "Save Adjustments"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Admission Fee Settlement */}
      {admissionModalStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-lg border border-border max-w-md w-full p-5 space-y-4 shadow-lg">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="font-semibold text-base text-text-main">Admission Fee Status</h3>
                <p className="text-xs text-text-muted mt-0.5">{admissionModalStudent.name}</p>
              </div>
              <button
                onClick={() => setAdmissionModalStudent(null)}
                className="p-1 text-text-muted hover:text-text-main"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-text-main mb-1">Admission Status</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdmStatus("paid")}
                    className={`py-2 px-2 rounded border text-center font-medium transition-colors text-xs ${
                      admStatus === "paid"
                        ? "bg-primary-soft text-primary border-primary"
                        : "bg-white text-text-muted border-border"
                    }`}
                  >
                    Paid
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdmStatus("unpaid")}
                    className={`py-2 px-2 rounded border text-center font-medium transition-colors text-xs ${
                      admStatus === "unpaid"
                        ? "bg-danger-bg text-danger-text border-danger-text"
                        : "bg-white text-text-muted border-border"
                    }`}
                  >
                    Unpaid
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdmStatus("notApplicable")}
                    className={`py-2 px-2 rounded border text-center font-medium transition-colors text-xs ${
                      admStatus === "notApplicable"
                        ? "bg-background text-text-main border-text-main font-semibold"
                        : "bg-white text-text-muted border-border"
                    }`}
                  >
                    Exempt / N/A
                  </button>
                </div>
              </div>

              {admStatus === "paid" && (
                <>
                  <div>
                    <label className="block font-medium text-text-main mb-1">
                      Admission Amount (LKR)
                    </label>
                    <Input
                      type="number"
                      min="0"
                      step="100"
                      value={admAmount}
                      onChange={(e) => setAdmAmount(e.target.value)}
                      className="h-9 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-text-main mb-1">Payment Method</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setAdmMethod("cash")}
                        className={`py-2 px-3 rounded border text-center font-medium transition-colors ${
                          admMethod === "cash"
                            ? "bg-primary-soft text-primary border-primary"
                            : "bg-white text-text-muted border-border"
                        }`}
                      >
                        Cash
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdmMethod("bank")}
                        className={`py-2 px-3 rounded border text-center font-medium transition-colors ${
                          admMethod === "bank"
                            ? "bg-primary-soft text-primary border-primary"
                            : "bg-white text-text-muted border-border"
                        }`}
                      >
                        Bank Transfer
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block font-medium text-text-main mb-1">Paid Date</label>
                    <Input
                      type="date"
                      value={admDate}
                      onChange={(e) => setAdmDate(e.target.value)}
                      className="h-9 text-xs"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-border">
              <Button
                variant="quiet"
                size="sm"
                onClick={() => setAdmissionModalStudent(null)}
                className="h-9 px-3"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSaveAdmissionFee}
                disabled={submittingAdmission}
                className="h-9 px-4 bg-primary text-on-primary"
              >
                {submittingAdmission ? "Saving..." : "Save Status"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Printable Receipt Preview */}
      {receiptModalNumber && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-lg border border-border max-w-lg w-full p-6 space-y-5 shadow-2xl overflow-y-auto max-h-[90vh]">
            {loadingReceipt ? (
              <div className="py-12 space-y-3">
                <Skeleton className="h-6 w-1/2 mx-auto" />
                <Skeleton className="h-4 w-3/4 mx-auto" />
                <Skeleton className="h-24 w-full" />
              </div>
            ) : receiptData ? (
              <div className="space-y-4">
                <div className="text-center border-b border-border pb-4">
                  <h2 className="text-lg font-bold text-text-main">
                    {receiptData.college?.name || "Tutorial College"}
                  </h2>
                  <p className="text-xs text-text-muted">{receiptData.college?.address}</p>
                  <div className="inline-block mt-2 px-3 py-1 bg-background border border-border rounded text-xs font-semibold uppercase tracking-wider text-primary">
                    Official Payment Receipt
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs py-1">
                  <div>
                    <span className="text-text-muted">Receipt No:</span>{" "}
                    <span className="font-mono font-bold text-text-main">
                      {receiptData.receiptNo}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-text-muted">Date:</span>{" "}
                    <span className="font-medium text-text-main">
                      {new Date(receiptData.date).toLocaleDateString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-muted">Student:</span>{" "}
                    <span className="font-bold text-text-main">{receiptData.studentName}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-text-muted">Grade:</span>{" "}
                    <span className="font-medium text-text-main">{receiptData.studentGrade}</span>
                  </div>
                </div>

                <div className="border border-border rounded overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-background border-b border-border text-text-muted">
                      <tr>
                        <th className="py-2 px-3 font-semibold">Description</th>
                        <th className="py-2 px-3 font-semibold text-right">Amount (LKR)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="py-3 px-3 text-text-main">
                          <div className="font-medium">{receiptData.description}</div>
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-sm text-text-main">
                          {receiptData.amountFormatted}
                        </td>
                      </tr>
                    </tbody>
                    <tfoot className="bg-background border-t border-border">
                      <tr>
                        <th className="py-2.5 px-3 font-bold text-sm text-text-main">Total Paid</th>
                        <th className="py-2.5 px-3 font-bold text-sm text-right text-primary">
                          {receiptData.amountFormatted}
                        </th>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            ) : (
              <div className="text-center py-6 text-sm text-danger-text">
                Receipt data could not be loaded.
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-border">
              <Button
                variant="quiet"
                size="sm"
                onClick={() => setReceiptModalNumber(null)}
                className="h-9 px-4"
              >
                Close
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="quiet"
                  size="sm"
                  onClick={() => window.print()}
                  className="h-9 px-3 border border-border text-xs"
                >
                  <Printer className="w-3.5 h-3.5 mr-1" />
                  Print
                </Button>
                {receiptModalNumber && (
                  <a
                    href={`/api/owner/fees/receipt/${receiptModalNumber}/pdf`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 px-3 text-xs bg-primary text-on-primary rounded font-medium hover:bg-primary-hover flex items-center gap-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PDF
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
