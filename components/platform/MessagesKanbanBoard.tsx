"use client";

import React, { useEffect, useState, useCallback } from "react";
import { PlatformShell } from "@/components/layout/PlatformShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Toast } from "@/components/ui/Toast";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  GripVertical,
  LayoutGrid,
  List,
  Mail,
  MessageSquare,
  Phone,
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

interface KanbanCol {
  id: MessageStage;
  title: string;
  accent: string;
  badgeCls: string;
  emptyText: string;
}

const DEMO_COLUMNS: KanbanCol[] = [
  {
    id: "new",
    title: "New Requests",
    accent: "border-t-[#1F5C4D]",
    badgeCls: "bg-[#E6F0EC] text-[#1F5C4D]",
    emptyText: "No new demo requests.",
  },
  {
    id: "in_progress",
    title: "In Progress",
    accent: "border-t-[#9A5B00]",
    badgeCls: "bg-[#FBF1DE] text-[#9A5B00]",
    emptyText: "Drag or move demos here once scheduled.",
  },
  {
    id: "won",
    title: "Won",
    accent: "border-t-[#1F5C4D]",
    badgeCls: "bg-[#E6F0EC] text-[#1F5C4D]",
    emptyText: "No converted demos yet.",
  },
  {
    id: "lost",
    title: "Lost",
    accent: "border-t-[#A32A2A]",
    badgeCls: "bg-[#FBE9E7] text-[#A32A2A]",
    emptyText: "No lost demos.",
  },
];

const CONTACT_COLUMNS: KanbanCol[] = [
  {
    id: "new",
    title: "New Messages",
    accent: "border-t-[#0369A1]",
    badgeCls: "bg-[#E0F2FE] text-[#0369A1]",
    emptyText: "No new contact messages.",
  },
  {
    id: "in_progress",
    title: "In Progress",
    accent: "border-t-[#9A5B00]",
    badgeCls: "bg-[#FBF1DE] text-[#9A5B00]",
    emptyText: "Drag or move messages here while replying.",
  },
  {
    id: "resolved",
    title: "Handled",
    accent: "border-t-[#5F6670]",
    badgeCls: "bg-[#F0EFEB] text-[#5F6670]",
    emptyText: "No handled messages yet.",
  },
];

export interface MessagesKanbanBoardProps {
  mode: MessageKind;
}

export function MessagesKanbanBoard({ mode }: MessagesKanbanBoardProps) {
  const [messages, setMessages] = useState<PlatformMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropStage, setDropStage] = useState<MessageStage | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; variant: "success" | "danger" } | null>(null);

  const columns = mode === "demo" ? DEMO_COLUMNS : CONTACT_COLUMNS;
  const pageTitle = mode === "demo" ? "Demo Pipeline" : "Contact Messages";
  const subtitle =
    mode === "demo"
      ? "Track /demo callback requests from New → In Progress → Won or Lost."
      : "Track /contact inquiries from New → In Progress → Handled.";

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

  async function moveMessage(id: string, nextStage: MessageStage) {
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
      if (!res.ok) throw new Error(data.error || "Failed to update stage.");
      const colTitle = columns.find((c) => c.id === nextStage)?.title || nextStage;
      setToast({ text: `Moved to ${colTitle}.`, variant: "success" });
    } catch (err: any) {
      setMessages(prev);
      setToast({ text: err?.message || "Failed to move card.", variant: "danger" });
    } finally {
      setUpdatingId(null);
    }
  }

  const q = search.trim().toLowerCase();
  const filtered = messages.filter((m) => {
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
      <PageHeader
        title={pageTitle}
        subtitle={subtitle}
        action={
          <div className="inline-flex p-1 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF]">
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-xs font-medium cursor-pointer ${
                viewMode === "kanban"
                  ? "bg-[#1F5C4D] text-[#FFFFFF]"
                  : "text-[#5F6670] hover:text-[#1C1F23]"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-xs font-medium cursor-pointer ${
                viewMode === "list"
                  ? "bg-[#1F5C4D] text-[#FFFFFF]"
                  : "text-[#5F6670] hover:text-[#1C1F23]"
              }`}
            >
              <List className="w-3.5 h-3.5" />
              List
            </button>
          </div>
        }
      />

      {/* Search & Summary Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div className="text-xs text-[#5F6670]">
          Showing <span className="font-semibold text-[#1C1F23] tabular-nums">{filtered.length}</span>{" "}
          {mode === "demo" ? "demo requests" : "contact messages"}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#5F6670] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, college, contact..."
            className="pl-8 h-9 min-h-[36px] text-xs"
            aria-label="Search"
          />
        </div>
      </div>

      {loading ? (
        <div
          className={`grid grid-cols-1 gap-4 ${
            columns.length === 4 ? "md:grid-cols-2 xl:grid-cols-4" : "lg:grid-cols-3"
          }`}
        >
          {columns.map((c) => (
            <Skeleton key={c.id} className="h-64 w-full rounded-[6px]" />
          ))}
        </div>
      ) : viewMode === "kanban" ? (
        <div
          className={`grid grid-cols-1 gap-4 items-start ${
            columns.length === 4 ? "md:grid-cols-2 xl:grid-cols-4" : "lg:grid-cols-3"
          }`}
        >
          {columns.map((col) => {
            const colItems = filtered.filter((m) => m.stage === col.id);
            const isOver = dropStage === col.id;
            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dropStage !== col.id) setDropStage(col.id);
                }}
                onDragLeave={() => {
                  if (dropStage === col.id) setDropStage(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("text/plain") || draggingId;
                  setDropStage(null);
                  setDraggingId(null);
                  if (id) moveMessage(id, col.id);
                }}
                className={`rounded-[8px] border border-t-4 ${col.accent} p-3 min-h-[340px] transition-colors ${
                  isOver
                    ? "border-[#1F5C4D] bg-[#E6F0EC]/40"
                    : "border-[#E4E1DA] bg-[#FAF9F6]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-3 px-1">
                  <h2 className="font-serif font-semibold text-sm text-[#1C1F23]">
                    {col.title}
                  </h2>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${col.badgeCls}`}
                  >
                    {colItems.length}
                  </span>
                </div>

                {colItems.length === 0 ? (
                  <div className="p-6 rounded-[6px] border border-dashed border-[#E4E1DA] bg-[#FFFFFF]/60 text-center text-xs text-[#5F6670]">
                    {col.emptyText}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {colItems.map((m) => (
                      <div
                        key={m.id}
                        draggable={updatingId !== m.id}
                        onDragStart={(e) => {
                          setDraggingId(m.id);
                          e.dataTransfer.setData("text/plain", m.id);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDropStage(null);
                        }}
                        className={`p-3.5 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF] space-y-2.5 transition-opacity cursor-grab active:cursor-grabbing ${
                          draggingId === m.id ? "opacity-50" : "opacity-100"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-[4px] text-[10px] font-semibold uppercase inline-flex items-center gap-1 ${col.badgeCls}`}
                          >
                            {mode === "demo" ? (
                              <MessageSquare className="w-3 h-3" />
                            ) : (
                              <Mail className="w-3 h-3" />
                            )}
                            {col.title}
                          </span>
                          <GripVertical
                            className="w-4 h-4 text-[#5F6670]/60 shrink-0"
                            aria-hidden="true"
                          />
                        </div>

                        <div>
                          <div className="font-semibold text-xs sm:text-sm text-[#1C1F23]">
                            {mode === "demo" ? m.collegeName || m.subject : m.subject}
                          </div>
                          <div className="text-[11px] text-[#5F6670] mt-0.5">
                            {m.name} &bull;{" "}
                            <span className="tabular-nums">
                              {new Date(m.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1 text-[11px] text-[#5F6670]">
                          <div className="flex items-center gap-1.5 text-[#1C1F23]">
                            <Phone className="w-3 h-3 text-[#1F5C4D] shrink-0" />
                            <span className="truncate">{m.contact}</span>
                          </div>
                          {(m.collegeName || m.studentCount) && (
                            <div className="flex items-center gap-1.5">
                              <Building2 className="w-3 h-3 text-[#1F5C4D] shrink-0" />
                              <span className="truncate">
                                {m.collegeName}
                                {m.studentCount ? ` (${m.studentCount} students)` : ""}
                              </span>
                            </div>
                          )}
                        </div>

                        {m.message && (
                          <p className="text-xs text-[#1C1F23] bg-[#FAF9F6] border border-[#E4E1DA] rounded-[4px] p-2 line-clamp-3 whitespace-pre-wrap">
                            {m.message}
                          </p>
                        )}

                        {/* Quick-move controls */}
                        <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-[#E4E1DA] flex-wrap">
                          {col.id !== "new" ? (
                            <button
                              type="button"
                              disabled={updatingId === m.id}
                              onClick={() =>
                                moveMessage(
                                  m.id,
                                  col.id === "in_progress" ? "new" : "in_progress"
                                )
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] text-[11px] font-medium text-[#5F6670] hover:bg-[#FAF9F6] hover:text-[#1C1F23] cursor-pointer"
                            >
                              <ArrowLeft className="w-3 h-3" />
                              Back
                            </button>
                          ) : (
                            <span />
                          )}

                          {col.id === "new" && (
                            <button
                              type="button"
                              disabled={updatingId === m.id}
                              onClick={() => moveMessage(m.id, "in_progress")}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] bg-[#E6F0EC] text-[#1F5C4D] text-[11px] font-semibold hover:bg-[#D5E8E1] cursor-pointer"
                            >
                              In Progress
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}

                          {col.id === "in_progress" && mode === "demo" && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={updatingId === m.id}
                                onClick={() => moveMessage(m.id, "won")}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] bg-[#E6F0EC] text-[#1F5C4D] text-[11px] font-semibold hover:bg-[#D5E8E1] cursor-pointer"
                              >
                                <Trophy className="w-3 h-3" />
                                Won
                              </button>
                              <button
                                type="button"
                                disabled={updatingId === m.id}
                                onClick={() => moveMessage(m.id, "lost")}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] bg-[#FBE9E7] text-[#A32A2A] text-[11px] font-semibold hover:bg-[#F7D7D3] cursor-pointer"
                              >
                                <XCircle className="w-3 h-3" />
                                Lost
                              </button>
                            </div>
                          )}

                          {col.id === "in_progress" && mode === "contact" && (
                            <button
                              type="button"
                              disabled={updatingId === m.id}
                              onClick={() => moveMessage(m.id, "resolved")}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] bg-[#E6F0EC] text-[#1F5C4D] text-[11px] font-semibold hover:bg-[#D5E8E1] cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Mark Handled
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center text-sm text-[#5F6670]">
          No {mode === "demo" ? "demo requests" : "contact messages"} match your search.
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((m) => (
            <Card
              key={m.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 text-xs min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2 py-0.5 rounded-[4px] text-[10px] font-semibold uppercase ${
                      columns.find((c) => c.id === m.stage)?.badgeCls || ""
                    }`}
                  >
                    {columns.find((c) => c.id === m.stage)?.title || m.stage}
                  </span>
                  <span className="font-semibold text-sm text-[#1C1F23]">
                    {mode === "demo" ? m.collegeName || m.subject : m.subject}
                  </span>
                  <span className="text-[#5F6670]">
                    &bull; {m.name} ({m.contact})
                  </span>
                </div>
                {m.message && <p className="text-[#5F6670]">{m.message}</p>}
              </div>
              <select
                value={m.stage}
                disabled={updatingId === m.id}
                onChange={(e) => moveMessage(m.id, e.target.value as MessageStage)}
                aria-label="Stage"
                className="min-h-[36px] px-2.5 rounded-[6px] border border-[#E4E1DA] bg-[#FFFFFF] text-xs text-[#1C1F23] shrink-0"
              >
                {columns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </Card>
          ))}
        </div>
      )}

      {toast && (
        <Toast
          message={toast.text}
          variant={toast.variant}
          onDismiss={() => setToast(null)}
        />
      )}
    </PlatformShell>
  );
}
