"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Banknote,
  Search,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  CheckCircle2,
  AlertCircle,
  Clock,
  RefreshCw,
  Building2,
  Calendar,
  CreditCard,
  UserCheck,
  CheckSquare,
  Square,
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
import { formatLKR } from "@/lib/money";
import type { ClassSalaryRecord, Invoice, SalaryStatus } from "@/types";

interface TeacherGroup {
  teacherId: string;
  teacherName: string;
  teacherEmail?: string;
  teacherPhone?: string;
  classes: ClassSalaryRecord[];
  totalReadyAmount: number;
  totalPaidAmount: number;
  totalOnHoldAmount: number;
  totalAmount: number;
  readyClassesCount: number;
  onHoldClassesCount: number;
  paidClassesCount: number;
  canPay: boolean;
}

interface OwnerSalaryClientViewProps {
  initialYearId: string;
}

export function OwnerSalaryClientView({ initialYearId }: OwnerSalaryClientViewProps) {
  // Navigation Tabs: "teachers" (overview & pay) | "invoices" (history & pdf download)
  const [activeTab, setActiveTab] = useState<"teachers" | "invoices">("teachers");

  // Selected Month (YYYY-MM)
  const currentMonthStr = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  };
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr());

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "ready" | "onHold" | "paid">("all");

  // Data states
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [teachers, setTeachers] = useState<TeacherGroup[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Pay Teacher Bottom Sheet State
  const [payingTeacher, setPayingTeacher] = useState<TeacherGroup | null>(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [depositDate, setDepositDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<"bank" | "cash" | "cheque">("bank");
  const [submittingPay, setSubmittingPay] = useState<boolean>(false);

  // Month navigation helpers
  const handlePrevMonth = () => {
    const [y, m] = selectedMonth.split("-").map(Number);
    const date = new Date(y, m - 2, 1);
    setSelectedMonth(
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
    );
  };

  const handleNextMonth = () => {
    const [y, m] = selectedMonth.split("-").map(Number);
    const date = new Date(y, m, 1);
    setSelectedMonth(
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
    );
  };

  const formatMonthDisplay = (monthStr: string) => {
    try {
      const [y, m] = monthStr.split("-").map(Number);
      const d = new Date(y, m - 1, 1);
      return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    } catch {
      return monthStr;
    }
  };

  // Fetch salaries data
  const fetchData = useCallback(
    async (isBackground = false) => {
      if (!isBackground) setLoading(true);
      else setRefreshing(true);
      setErrorMsg(null);

      try {
        const res = await fetch(
          `/api/owner/salaries?yearId=${initialYearId}&month=${selectedMonth}`
        );
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "Failed to load salaries.");
        }

        setTeachers(data.teachers || []);
        setInvoices(data.invoices || []);
      } catch (err: any) {
        console.error("Fetch salaries error:", err);
        setErrorMsg(err.message || "Failed to load salary records.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [initialYearId, selectedMonth]
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Toast helper
  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 4000);
  };

  // Open Pay Modal
  const openPayModal = (teacher: TeacherGroup) => {
    setPayingTeacher(teacher);
    // Pre-tick ready classes
    const readyIds = teacher.classes
      .filter((c) => c.status === "ready" && !c.isPaid)
      .map((c) => c.classId);
    setSelectedClassIds(readyIds);
    setDepositDate(new Date().toISOString().slice(0, 10));
    setPaymentMethod("bank");
  };

  const toggleClassSelection = (classId: string) => {
    if (selectedClassIds.includes(classId)) {
      setSelectedClassIds(selectedClassIds.filter((id) => id !== classId));
    } else {
      setSelectedClassIds([...selectedClassIds, classId]);
    }
  };

  // Submit Payment
  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingTeacher) return;
    if (selectedClassIds.length === 0) {
      showToast("Please select at least one ready class to pay.", "error");
      return;
    }

    setSubmittingPay(true);
    try {
      const res = await fetch("/api/owner/salaries/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacherId: payingTeacher.teacherId,
          month: selectedMonth,
          classIds: selectedClassIds,
          depositDate,
          paymentMethod,
          yearId: initialYearId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to process payment.");
      }

      showToast(`Payment processed! Invoice ${data.invoice?.invoiceNo} generated.`, "success");
      setPayingTeacher(null);
      await fetchData(true);
    } catch (err: any) {
      showToast(err.message || "Payment processing failed.", "error");
    } finally {
      setSubmittingPay(false);
    }
  };

  // Overall calculations
  const totalReadyAcrossAll = teachers.reduce((sum, t) => sum + t.totalReadyAmount, 0);
  const totalPaidAcrossAll = teachers.reduce((sum, t) => sum + t.totalPaidAmount, 0);
  const totalOnHoldAcrossAll = teachers.reduce((sum, t) => sum + t.totalOnHoldAmount, 0);
  const totalTeachersCount = teachers.length;

  // Filtered teachers
  const filteredTeachers = teachers.filter((t) => {
    const matchesQuery =
      searchQuery === "" ||
      t.teacherName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.classes.some((c) => c.className.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesQuery) return false;

    if (statusFilter === "ready") return t.readyClassesCount > 0;
    if (statusFilter === "onHold") return t.onHoldClassesCount > 0;
    if (statusFilter === "paid") return t.paidClassesCount > 0;
    return true;
  });

  const activeSelectedTeacher =
    filteredTeachers.find((t) => t.teacherId === selectedTeacherId) ||
    filteredTeachers[0] ||
    null;

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Notification */}
      {toastMsg && (
        <div
          className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-[6px] border text-sm font-medium shadow-sm transition-all ${
            toastMsg.type === "success"
              ? "bg-primary-soft text-primary border-primary/30"
              : "bg-danger-bg text-danger-text border-danger-border"
          }`}
        >
          {toastMsg.text}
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
            {formatMonthDisplay(selectedMonth)}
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

        <div className="flex items-center space-x-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => fetchData(true)}
            disabled={refreshing}
            className="text-xs h-9 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>{refreshing ? "Syncing..." : "Sync & Recalc"}</span>
          </Button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="p-3.5 border-primary/30 bg-primary-soft/30">
          <div className="flex items-center justify-between">
            <span className="text-xs text-primary font-semibold">Ready to Pay</span>
            <span className="text-[11px] font-medium text-primary bg-white/80 px-2 py-0.5 rounded-full border border-primary/30">
              Ready
            </span>
          </div>
          <div className="text-xl font-bold text-primary mt-1 tabular-nums">
            {formatLKR(totalReadyAcrossAll)}
          </div>
          <div className="text-[11px] text-text-muted mt-0.5">
            Classes meeting session targets
          </div>
        </Card>

        <Card className="p-3.5 border-border bg-white">
          <div className="flex items-center justify-between">
            <span className="text-xs text-text-muted font-semibold">Paid Payouts</span>
            <span className="text-[11px] font-medium text-text-muted bg-background px-2 py-0.5 rounded-full border border-border">
              {invoices.length} invoices
            </span>
          </div>
          <div className="text-xl font-bold text-text-main mt-1 tabular-nums">
            {formatLKR(totalPaidAcrossAll)}
          </div>
          <div className="text-[11px] text-text-muted mt-0.5">
            Deposited for {formatMonthDisplay(selectedMonth)}
          </div>
        </Card>

        <Card className="p-3.5 border-warning-border bg-warning-bg/30">
          <div className="flex items-center justify-between">
            <span className="text-xs text-warning-text font-semibold">On Hold</span>
            <span className="text-[11px] font-medium text-warning-text bg-white/80 px-2 py-0.5 rounded-full border border-warning-border">
              Pending
            </span>
          </div>
          <div className="text-xl font-bold text-warning-text mt-1 tabular-nums">
            {formatLKR(totalOnHoldAcrossAll)}
          </div>
          <div className="text-[11px] text-text-muted mt-0.5">
            Target sessions pending
          </div>
        </Card>

        <Card className="p-3.5 border-border bg-white">
          <div className="flex items-center justify-between">
            <span className="text-xs text-text-muted font-semibold">Active Teachers</span>
            <span className="text-[11px] font-medium text-primary bg-primary-soft px-2 py-0.5 rounded-full">
              {initialYearId}
            </span>
          </div>
          <div className="text-xl font-bold text-text-main mt-1 tabular-nums">
            {totalTeachersCount}
          </div>
          <div className="text-[11px] text-text-muted mt-0.5">
            Assigned in {initialYearId}
          </div>
        </Card>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-border space-x-1 overflow-x-auto text-xs font-medium">
        <button
          type="button"
          onClick={() => setActiveTab("teachers")}
          className={`py-2.5 px-3.5 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "teachers"
              ? "border-primary text-primary font-bold"
              : "border-transparent text-text-muted hover:text-text-main"
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>Teachers &amp; Classes</span>
          <span className="text-[10px] font-bold bg-background text-text-muted px-1.5 py-0.2 rounded-full">
            {teachers.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("invoices")}
          className={`py-2.5 px-3.5 border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === "invoices"
              ? "border-primary text-primary font-bold"
              : "border-transparent text-text-muted hover:text-text-main"
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Paid Invoices</span>
          <span className="text-[10px] font-bold bg-background text-text-muted px-1.5 py-0.2 rounded-full">
            {invoices.length}
          </span>
        </button>
      </div>

      {/* TAB 1: Teachers & Classes */}
      {activeTab === "teachers" && (
        <div className="space-y-4">
          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-text-muted" />
              <Input
                placeholder="Search by teacher name or subject..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="w-full sm:w-48">
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                aria-label="Filter status"
              >
                <option value="all">All Statuses</option>
                <option value="ready">Has Ready Classes</option>
                <option value="onHold">Has On Hold Classes</option>
                <option value="paid">Has Paid Classes</option>
              </Select>
            </div>
          </div>

          {/* Error Message */}
          {errorMsg && (
            <div className="p-4 bg-danger-bg border border-danger-border rounded-[6px] text-sm text-danger-text flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Loading Skeleton */}
          {loading && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-3">
                {[1, 2, 3].map((i) => (
                  <Card key={i} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <Skeleton variant="text" className="w-36 h-4" />
                      <Skeleton className="w-20 h-5" />
                    </div>
                    <Skeleton variant="text" className="w-48" />
                  </Card>
                ))}
              </div>
              <div className="lg:col-span-7">
                <Card className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-6 w-44" />
                    <Skeleton className="h-9 w-28" />
                  </div>
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </Card>
              </div>
            </div>
          )}

          {/* Error State */}
          {!loading && errorMsg && (
            <ErrorState
              title="Could not load salary records"
              message={errorMsg}
              onRetry={() => fetchData()}
            />
          )}

          {/* Empty State */}
          {!loading && !errorMsg && filteredTeachers.length === 0 && (
            <EmptyState
              title="No teacher records found"
              description={`No classes or salary calculations found for ${formatMonthDisplay(selectedMonth)}.`}
              icon={<Banknote className="w-8 h-8" strokeWidth={1.75} />}
            />
          )}

          {/* DESKTOP VIEW (>=1024px): 2 COLUMNS (Left: Teachers with Ready Total; Right: Selected Teacher Class Table + Pay Panel) */}
          {!loading && filteredTeachers.length > 0 && (
            <div className="hidden lg:grid lg:grid-cols-12 lg:gap-6 items-start">
              {/* Left Column: Teachers List */}
              <div className="lg:col-span-5 xl:col-span-4 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-text-muted px-1">
                  Assigned Teachers ({filteredTeachers.length})
                </div>

                <div className="space-y-2.5">
                  {filteredTeachers.map((teacher) => {
                    const isSelected = activeSelectedTeacher?.teacherId === teacher.teacherId;
                    return (
                      <div
                        key={teacher.teacherId}
                        onClick={() => setSelectedTeacherId(teacher.teacherId)}
                        className={`p-4 bg-surface border rounded-[6px] cursor-pointer transition-all ${
                          isSelected
                            ? "border-primary ring-1 ring-primary bg-primary-soft/20 shadow-none"
                            : "border-border hover:border-primary/60 hover:bg-background"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <h4 className="font-bold text-sm text-text-main truncate">
                              {teacher.teacherName}
                            </h4>
                            <div className="text-xs text-text-muted mt-0.5 truncate">
                              {teacher.classes.length} class(es) assigned
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-[11px] font-medium text-text-muted uppercase tracking-wider">
                              Ready
                            </div>
                            <div className="font-bold text-sm text-primary">
                              {formatLKR(teacher.totalReadyAmount)}
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-border flex items-center justify-between text-xs text-text-muted">
                          <span>
                            On hold: <strong className="text-warning-text">{formatLKR(teacher.totalOnHoldAmount)}</strong>
                          </span>

                          <Button
                            variant="primary"
                            size="sm"
                            disabled={!teacher.canPay}
                            onClick={(e) => {
                              e.stopPropagation();
                              openPayModal(teacher);
                            }}
                            className="h-7 text-xs px-3"
                          >
                            Pay
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Selected Teacher Class Table & Pay Panel */}
              <div className="lg:col-span-7 xl:col-span-8 space-y-4">
                {activeSelectedTeacher && (
                  <div className="space-y-4">
                    {/* Selected Teacher Details Strip */}
                    <div className="bg-surface border border-border rounded-[6px] p-4 flex items-center justify-between">
                      <div>
                        <h3 className="font-bold text-base text-text-main">
                          {activeSelectedTeacher.teacherName}
                        </h3>
                        <p className="text-xs text-text-muted mt-0.5">
                          {activeSelectedTeacher.teacherEmail || activeSelectedTeacher.teacherPhone || "Teacher breakdown for selected month"}
                        </p>
                      </div>

                      <div className="flex items-center gap-4 text-right">
                        <div>
                          <div className="text-xs text-text-muted">Total Ready</div>
                          <div className="font-bold text-base text-primary">
                            {formatLKR(activeSelectedTeacher.totalReadyAmount)}
                          </div>
                        </div>

                        <Button
                          variant="primary"
                          size="sm"
                          disabled={!activeSelectedTeacher.canPay}
                          onClick={() => openPayModal(activeSelectedTeacher)}
                          className="h-9 px-4"
                        >
                          Pay Teacher
                        </Button>
                      </div>
                    </div>

                    {/* Class records semantic table */}
                    <div className="bg-surface border border-border rounded-[6px] overflow-hidden">
                      <table className="w-full text-left text-sm border-collapse">
                        <thead>
                          <tr className="bg-background border-b border-border text-xs font-semibold text-text-muted uppercase tracking-wider">
                            <th className="py-3 px-4">Class</th>
                            <th className="py-3 px-4">Sessions Progress</th>
                            <th className="py-3 px-4 text-center">Students</th>
                            <th className="py-3 px-4 text-right">Teacher Share</th>
                            <th className="py-3 px-4 text-center">Status</th>
                            <th className="py-3 px-4 text-right">Invoice</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {activeSelectedTeacher.classes.map((cls) => {
                            const progressPercent = Math.min(
                              100,
                              Math.round((cls.heldSessions / (cls.requiredSessions || 1)) * 100)
                            );

                            return (
                              <tr key={cls.id} className="hover:bg-background/50 transition-colors">
                                <td className="py-3.5 px-4 font-semibold text-text-main">
                                  {cls.className}
                                </td>
                                <td className="py-3.5 px-4">
                                  <div className="text-xs font-medium text-text-main">
                                    {cls.heldSessions} of {cls.requiredSessions} sessions
                                  </div>
                                  <div className="w-32 h-1.5 bg-border rounded-full overflow-hidden mt-1">
                                    <div
                                      className={`h-full transition-all rounded-full ${
                                        cls.status === "paid" || cls.status === "ready"
                                          ? "bg-primary"
                                          : "bg-warning-text"
                                      }`}
                                      style={{ width: `${progressPercent}%` }}
                                    />
                                  </div>
                                </td>
                                <td className="py-3.5 px-4 text-center text-xs text-text-muted">
                                  {cls.studentCount}
                                </td>
                                <td className="py-3.5 px-4 text-right font-bold text-text-main">
                                  {formatLKR(cls.amount)}
                                </td>
                                <td className="py-3.5 px-4 text-center">
                                  <StatusChip status={cls.status} />
                                </td>
                                <td className="py-3.5 px-4 text-right">
                                  {cls.isPaid && cls.invoiceNo ? (
                                    <a
                                      href={`/api/salaries/invoice/${cls.invoiceNo}/pdf`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary bg-primary-soft px-2 py-1 rounded-[4px] hover:bg-primary/30 transition-colors"
                                    >
                                      <Download className="w-3 h-3" />
                                      <span>{cls.invoiceNo}</span>
                                    </a>
                                  ) : (
                                    <span className="text-xs text-text-muted">—</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Pay Teacher Panel */}
                    <div className="bg-surface border border-border rounded-[6px] p-5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <h4 className="font-bold text-sm text-text-main">
                            Payment Status & Action
                          </h4>
                          <p className="text-xs text-text-muted mt-0.5">
                            {activeSelectedTeacher.canPay
                              ? `${activeSelectedTeacher.readyClassesCount} class(es) have completed monthly session targets and are ready for disbursement.`
                              : "No classes are ready to pay yet. Target sessions must be held before payment."}
                          </p>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <div className="text-xs text-text-muted">Disbursement Amount</div>
                            <div className="font-bold text-lg text-primary">
                              {formatLKR(activeSelectedTeacher.totalReadyAmount)}
                            </div>
                          </div>

                          <Button
                            variant="primary"
                            disabled={!activeSelectedTeacher.canPay}
                            onClick={() => openPayModal(activeSelectedTeacher)}
                            className="px-5"
                          >
                            Pay Teacher
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TABLET VIEW (768px - 1023px): Stacked with Full-Width Tables */}
          {!loading && filteredTeachers.length > 0 && (
            <div className="hidden md:block lg:hidden space-y-4">
              {filteredTeachers.map((teacher) => (
                <div
                  key={teacher.teacherId}
                  className="bg-surface border border-border rounded-[6px] overflow-hidden"
                >
                  <div className="p-4 bg-background border-b border-border flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-base text-text-main">
                        {teacher.teacherName}
                      </h3>
                      <div className="text-xs text-text-muted mt-0.5">
                        {teacher.classes.length} class(es) • {teacher.teacherEmail || teacher.teacherPhone || ""}
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="text-xs text-text-muted">Ready Payout</div>
                        <div className="font-bold text-base text-primary">
                          {formatLKR(teacher.totalReadyAmount)}
                        </div>
                      </div>

                      <Button
                        variant="primary"
                        size="sm"
                        disabled={!teacher.canPay}
                        onClick={() => openPayModal(teacher)}
                      >
                        Pay Teacher
                      </Button>
                    </div>
                  </div>

                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-border text-xs font-semibold text-text-muted uppercase tracking-wider bg-background/50">
                        <th className="py-2.5 px-4">Class</th>
                        <th className="py-2.5 px-4">Sessions</th>
                        <th className="py-2.5 px-4 text-center">Students</th>
                        <th className="py-2.5 px-4 text-right">Amount</th>
                        <th className="py-2.5 px-4 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {teacher.classes.map((cls) => (
                        <tr key={cls.id} className="hover:bg-background/30">
                          <td className="py-3 px-4 font-semibold text-text-main">
                            {cls.className}
                          </td>
                          <td className="py-3 px-4 text-xs text-text-muted">
                            {cls.heldSessions} / {cls.requiredSessions} sessions
                          </td>
                          <td className="py-3 px-4 text-center text-xs text-text-muted">
                            {cls.studentCount}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-text-main">
                            {formatLKR(cls.amount)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <StatusChip status={cls.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}

          {/* MOBILE VIEW (<768px): Exact Existing Card Stack */}
          {!loading && (
            <div className="block md:hidden space-y-4">
              {filteredTeachers.map((teacher) => (
                <div
                  key={teacher.teacherId}
                  className="bg-surface border border-border rounded-[6px] overflow-hidden"
                >
                  {/* Teacher Header Bar */}
                  <div className="p-4 bg-background border-b border-border flex flex-col justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-base text-text-main">
                        {teacher.teacherName}
                      </h3>
                      <div className="flex items-center gap-3 text-xs text-text-muted mt-0.5">
                        {teacher.teacherPhone && <span>{teacher.teacherPhone}</span>}
                        {teacher.teacherEmail && <span>{teacher.teacherEmail}</span>}
                        <span>• {teacher.classes.length} class(es)</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs text-text-muted">Ready to Pay</div>
                        <div className="font-bold text-base text-primary">
                          {formatLKR(teacher.totalReadyAmount)}
                        </div>
                      </div>

                      <Button
                        variant="primary"
                        size="sm"
                        disabled={!teacher.canPay}
                        onClick={() => openPayModal(teacher)}
                        className="whitespace-nowrap"
                      >
                        Pay Teacher
                      </Button>
                    </div>
                  </div>

                  {/* Teacher's Classes List */}
                  <div className="divide-y divide-border">
                    {teacher.classes.map((cls) => {
                      const progressPercent = Math.min(
                        100,
                        Math.round((cls.heldSessions / (cls.requiredSessions || 1)) * 100)
                      );

                      return (
                        <div
                          key={cls.id}
                          className="p-4 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm text-text-main">
                                {cls.className}
                              </span>
                              <StatusChip status={cls.status} />
                            </div>

                            <div className="flex items-center gap-3 text-xs text-text-muted">
                              <span className="font-medium text-text-main">
                                {cls.heldSessions} of {cls.requiredSessions} sessions
                              </span>
                              <span>•</span>
                              <span>{cls.studentCount} enrolled student(s)</span>
                            </div>

                            <div className="w-48 h-1.5 bg-border rounded-full overflow-hidden mt-1">
                              <div
                                className={`h-full transition-all rounded-full ${
                                  cls.status === "paid"
                                    ? "bg-primary"
                                    : cls.status === "ready"
                                    ? "bg-primary"
                                    : "bg-warning-text"
                                }`}
                                style={{ width: `${progressPercent}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-4 text-right">
                            <div>
                              <div className="font-bold text-sm text-text-main">
                                {formatLKR(cls.amount)}
                              </div>
                              <div className="text-xs text-text-muted">
                                Teacher share
                              </div>
                            </div>

                            {cls.isPaid && cls.invoiceNo && (
                              <a
                                href={`/api/salaries/invoice/${cls.invoiceNo}/pdf`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-primary bg-primary-soft px-2.5 py-1.5 rounded-[4px] hover:bg-primary/30 transition-colors"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>{cls.invoiceNo}</span>
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Paid Invoices History */}
      {activeTab === "invoices" && (
        <div className="space-y-4">
          {invoices.length === 0 ? (
            <EmptyState
              title="No invoices generated yet"
              description={`No teacher payouts have been recorded for ${formatMonthDisplay(selectedMonth)}.`}
              icon={<FileText className="w-8 h-8" strokeWidth={1.75} />}
            />
          ) : (
            <div className="bg-surface border border-border rounded-[6px] overflow-hidden divide-y divide-border">
              {invoices.map((inv) => (
                <div
                  key={inv.invoiceNo}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-background/50 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-primary">
                        {inv.invoiceNo}
                      </span>
                      <StatusChip status="paid" label="Deposited" />
                    </div>

                    <div className="text-sm font-semibold text-text-main">
                      {inv.teacherName}
                    </div>

                    <div className="text-xs text-text-muted flex flex-wrap gap-2">
                      <span>Month: {inv.month}</span>
                      <span>•</span>
                      <span>Deposit Date: {inv.depositDate || "N/A"}</span>
                      <span>•</span>
                      <span className="capitalize">Method: {inv.paymentMethod || "bank"}</span>
                    </div>

                    <div className="text-xs text-text-muted pt-1">
                      Classes:{" "}
                      {inv.classes.map((c) => `${c.className} (${c.sessionsHeld} sessions)`).join(", ")}
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2">
                    <div className="text-right">
                      <div className="font-bold text-base text-text-main">
                        {formatLKR(inv.totalAmount)}
                      </div>
                      <div className="text-xs text-text-muted">Total payout</div>
                    </div>

                    <a
                      href={`/api/salaries/invoice/${inv.invoiceNo}/pdf`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-surface bg-primary px-3 py-1.5 rounded-[4px] hover:bg-primary-hover transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF</span>
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Pay Teacher Bottom Sheet */}
      <BottomSheet
        open={Boolean(payingTeacher)}
        onClose={() => setPayingTeacher(null)}
        title={payingTeacher ? `Pay ${payingTeacher.teacherName}` : "Pay Teacher"}
        description={`Record salary payout and generate sequential invoice for ${formatMonthDisplay(selectedMonth)}.`}
      >
        {payingTeacher && (
          <form onSubmit={handlePaySubmit} className="space-y-4 pt-2">
            {/* Ready Classes Selection List */}
            <div>
              <label className="block text-xs font-semibold text-text-main uppercase tracking-wider mb-2">
                Select Ready Classes to Pay
              </label>

              <div className="border border-border rounded-[6px] divide-y divide-border max-h-56 overflow-y-auto">
                {payingTeacher.classes
                  .filter((c) => !c.isPaid)
                  .map((cls) => {
                    const isReady = cls.status === "ready";
                    const isChecked = selectedClassIds.includes(cls.classId);

                    return (
                      <div
                        key={cls.classId}
                        onClick={() => isReady && toggleClassSelection(cls.classId)}
                        className={`p-3 flex items-center justify-between gap-3 select-none ${
                          isReady
                            ? "cursor-pointer hover:bg-background"
                            : "bg-background/60 opacity-60 cursor-not-allowed"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          {isReady ? (
                            isChecked ? (
                              <CheckSquare className="w-5 h-5 text-primary" />
                            ) : (
                              <Square className="w-5 h-5 text-text-muted" />
                            )
                          ) : (
                            <Clock className="w-5 h-5 text-warning-text" />
                          )}

                          <div>
                            <div className="font-semibold text-sm text-text-main">
                              {cls.className}
                            </div>
                            <div className="text-xs text-text-muted">
                              {cls.heldSessions} of {cls.requiredSessions} sessions held • {cls.studentCount} students
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="font-bold text-sm text-text-main">
                            {formatLKR(cls.amount)}
                          </div>
                          <StatusChip status={cls.status} />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* Total Calculated Payout */}
            <div className="p-3 bg-background border border-border rounded-[6px] flex items-center justify-between">
              <span className="font-semibold text-sm text-text-muted">
                Invoice Total Amount ({selectedClassIds.length} classes):
              </span>
              <span className="font-bold text-lg text-primary">
                {formatLKR(
                  payingTeacher.classes
                    .filter((c) => selectedClassIds.includes(c.classId))
                    .reduce((sum, c) => sum + c.amount, 0)
                )}
              </span>
            </div>

            {/* Deposit Date */}
            <div>
              <label className="block text-xs font-semibold text-text-main mb-1">
                Deposit Date <span className="text-danger-text">*</span>
              </label>
              <Input
                type="date"
                required
                value={depositDate}
                onChange={(e) => setDepositDate(e.target.value)}
              />
            </div>

            {/* Payment Method */}
            <div>
              <label className="block text-xs font-semibold text-text-main mb-1">
                Payment Method <span className="text-danger-text">*</span>
              </label>
              <Select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as any)}
              >
                <option value="bank">Bank Transfer / Direct Deposit</option>
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
              </Select>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                onClick={() => setPayingTeacher(null)}
                disabled={submittingPay}
              >
                Cancel
              </Button>

              <Button
                type="submit"
                variant="primary"
                className="flex-1"
                disabled={submittingPay || selectedClassIds.length === 0}
              >
                {submittingPay ? "Processing..." : "Generate Invoice & Pay"}
              </Button>
            </div>
          </form>
        )}
      </BottomSheet>
    </div>
  );
}
