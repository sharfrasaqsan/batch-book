"use client";

import React, { useEffect, useState, useCallback } from "react";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Toast } from "@/components/ui/Toast";
import { Pagination } from "@/components/ui/Pagination";
import {
  Building2,
  CheckCircle2,
  Mail,
  MessageSquare,
  Phone,
  RotateCcw,
  Search,
  Trophy,
  XCircle,
} from "lucide-react";

export type MessageStage = "new" | "in_progress" | "resolved" | "won" | "lost";
export type MessageKind = "demo" | "contact";

interface PlatformMessage {
  id: string;
  kind: MessageKind;
  stage: MessageStage;
  name: string;
  contact: string;
  collegeName: string;
  studentCount: string;
  subject: string;
  message: string;
  createdAt: string;
  resolvedAt: string | null;
}

interface StageMeta {
  id: MessageStage;
  label: string;
  badgeCls: string;
}

const DEMO_STAGES: StageMeta[] = [
  { id: "new", label: "New", badgeCls: "bg-primary-soft text-primary" },
  { id: "in_progress", label: "In Progress", badgeCls: "bg-warning-bg text-warning-text" },
  { id: "won", label: "Won", badgeCls: "bg-primary-soft text-primary" },
  { id: "lost", label: "Lost", badgeCls: "bg-danger-bg text-danger-text" },
];

const CONTACT_STAGES: StageMeta[] = [
  { id: "new", label: "New", badgeCls: "bg-primary-soft text-primary" },
  { id: "in_progress", label: "In Progress", badgeCls: "bg-warning-bg text-warning-text" },
  { id: "resolved", label: "Handled", badgeCls: "bg-background text-text-muted" },
];

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-LK", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export interface MessagesListClientProps {
  mode: MessageKind;
}

export function MessagesListClient({ mode }: MessagesListClientProps) {
  const [messages, setMessages] = useState<PlatformMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<"all" | MessageStage>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; variant: "success" | "danger" } | null>(null);

  const stages = mode === "demo" ? DEMO_STAGES : CONTACT_STAGES;
  const pageTitle = mode === "demo" ? "Demo Requests" : "Contact Messages";
  const subtitle =
    mode === "demo"
      ? "Review and update /demo callback requests."
      : "Review and respond to /contact inquiries.";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/platform/messages");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load.");
      const all: PlatformMessage[] = data.messages || [];
      setMessages(all.filter((m) => m.kind === mode));
    } catch (err: any) {
      setToast({ text: err?.message || "Failed to load.", variant: "danger" });
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    load();
  }, [load]);

  async function updateStage(id: string, nextStage: MessageStage) {
    const prev = messages;
    const target = prev.find((m) => m.id === id);
    if (!target || target.stage === nextStage) return;

    setMessages((cur) =>
      cur.map((m) =>
        m.id === id
          ? {
              ...m,
              stage: nextStage,
              resolvedAt:
                nextStage === "resolved" || nextStage === "won" || nextStage === "lost"
                  ? new Date().toISOString()
                  : null,
            }
          : m
      )
    );
    setUpdatingId(id);

    try {
      const res = await fetch(`/api/platform/messages/${id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: nextStage }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update status.");
      const label = stages.find((s) => s.id === nextStage)?.label || nextStage;
      setToast({ text: `Marked as ${label}.`, variant: "success" });
    } catch (err: any) {
      setMessages(prev);
      setToast({ text: err?.message || "Failed to update status.", variant: "danger" });
    } finally {
      setUpdatingId(null);
    }
  }

  const q = search.trim().toLowerCase();
  const filtered = messages.filter((m) => {
    if (stageFilter !== "all" && m.stage !== stageFilter) return false;
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      m.collegeName.toLowerCase().includes(q) ||
      m.contact.toLowerCase().includes(q) ||
      m.subject.toLowerCase().includes(q) ||
      m.message.toLowerCase().includes(q)
    );
  });

  return (
    <PlatformShell pageTitle={pageTitle}>
      {toast && (
        <Toast
          message={toast.text}
          variant={toast.variant}
          onDismiss={() => setToast(null)}
        />
      )}

      <div className="space-y-6">
        <PageHeader title={pageTitle} subtitle={subtitle} />

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setStageFilter("all");
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-[6px] text-xs font-medium border transition-colors ${
                stageFilter === "all"
                  ? "bg-primary text-on-primary border-primary"
                  : "bg-surface text-text-muted border-border hover:text-text-main"
              }`}
            >
              All ({messages.length})
            </button>
            {stages.map((s) => {
              const count = messages.filter((m) => m.stage === s.id).length;
              const active = stageFilter === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setStageFilter(s.id);
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-[6px] text-xs font-medium border transition-colors ${
                    active
                      ? "bg-primary text-on-primary border-primary"
                      : "bg-surface text-text-muted border-border hover:text-text-main"
                  }`}
                >
                  {s.label} ({count})
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search name, college, contact..."
              className="pl-9"
              aria-label="Search"
            />
          </div>
        </div>

        {/* List */}
        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Card key={i} className="p-4 space-y-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-72" />
              </Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <Card className="p-8 text-center text-sm text-text-muted">
            {mode === "demo"
              ? "No demo requests match the current filter."
              : "No contact messages match the current filter."}
          </Card>
        ) : (
          <>
            <div className="space-y-3">
              {filtered
                .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                .map((item) => {
              const meta = stages.find((s) => s.id === item.stage) || stages[0];
              const isBusy = updatingId === item.id;

              return (
                <Card key={item.id} className="p-4 sm:p-5">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${meta.badgeCls}`}
                        >
                          {mode === "demo" ? (
                            <MessageSquare className="w-3 h-3" />
                          ) : (
                            <Mail className="w-3 h-3" />
                          )}
                          <span>{meta.label}</span>
                        </span>
                        <span className="font-semibold text-sm text-text-main">
                          {item.name || "Visitor"}
                        </span>
                        {item.collegeName && (
                          <span className="inline-flex items-center gap-1 text-xs text-text-muted">
                            <Building2 className="w-3.5 h-3.5" />
                            <span>{item.collegeName}</span>
                          </span>
                        )}
                        {item.studentCount && (
                          <span className="text-xs text-text-muted">
                            · {item.studentCount} students
                          </span>
                        )}
                      </div>

                      {item.subject && item.subject !== "Demo Request" && (
                        <div className="text-xs font-medium text-text-main">{item.subject}</div>
                      )}

                      {item.message && (
                        <p className="text-sm text-text-main whitespace-pre-line leading-relaxed">
                          {item.message}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-4 text-xs text-text-muted pt-1">
                        {item.contact && (
                          <span className="inline-flex items-center gap-1 font-medium text-primary">
                            <Phone className="w-3.5 h-3.5" />
                            <span>{item.contact}</span>
                          </span>
                        )}
                        <span className="tabular-nums">{formatTime(item.createdAt)}</span>
                      </div>
                    </div>

                    {/* Stage Actions */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {item.stage !== "in_progress" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => updateStage(item.id, "in_progress")}
                          className="min-h-[36px] px-3 py-1.5 rounded-[6px] border border-border bg-background text-xs font-medium text-text-main hover:border-primary hover:text-primary transition-colors disabled:opacity-50"
                        >
                          In Progress
                        </button>
                      )}

                      {mode === "demo" ? (
                        <>
                          {item.stage !== "won" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => updateStage(item.id, "won")}
                              className="min-h-[36px] px-3 py-1.5 inline-flex items-center gap-1 rounded-[6px] bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover transition-colors disabled:opacity-50"
                            >
                              <Trophy className="w-3.5 h-3.5" />
                              <span>Won</span>
                            </button>
                          )}
                          {item.stage !== "lost" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => updateStage(item.id, "lost")}
                              className="min-h-[36px] px-3 py-1.5 inline-flex items-center gap-1 rounded-[6px] border border-danger-border bg-danger-bg text-danger-text text-xs font-medium hover:bg-danger-border transition-colors disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Lost</span>
                            </button>
                          )}
                        </>
                      ) : (
                        item.stage !== "resolved" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => updateStage(item.id, "resolved")}
                            className="min-h-[36px] px-3 py-1.5 inline-flex items-center gap-1 rounded-[6px] bg-primary text-on-primary text-xs font-medium hover:bg-primary-hover transition-colors disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Handled</span>
                          </button>
                        )
                      )}

                      {(item.stage === "resolved" || item.stage === "won" || item.stage === "lost") && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => updateStage(item.id, "new")}
                          className="min-h-[36px] px-2.5 py-1.5 inline-flex items-center gap-1 rounded-[6px] border border-border bg-surface text-xs font-medium text-text-muted hover:text-text-main transition-colors disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reopen</span>
                        </button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
            </div>
            <Pagination
              currentPage={currentPage}
              totalItems={filtered.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              pageSizeOptions={[20, 40, 60]}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setCurrentPage(1);
              }}
              itemLabel={mode === "demo" ? "demos" : "messages"}
              hideOnSinglePage
            />
          </>
        )}
      </div>
    </PlatformShell>
  );
}
