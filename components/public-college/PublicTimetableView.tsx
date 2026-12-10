"use client";

import React, { useMemo, useState } from "react";
import { Calendar, Clock, Filter, LayoutGrid, List, Search, User } from "lucide-react";
import { formatTimeDisplay } from "@/lib/dates";
import type { PublicCollegeSlot } from "@/lib/public-college";

const WEEKDAY_ORDER = [
  { index: 1, name: "Monday", shortName: "Mon" },
  { index: 2, name: "Tuesday", shortName: "Tue" },
  { index: 3, name: "Wednesday", shortName: "Wed" },
  { index: 4, name: "Thursday", shortName: "Thu" },
  { index: 5, name: "Friday", shortName: "Fri" },
  { index: 6, name: "Saturday", shortName: "Sat" },
  { index: 0, name: "Sunday", shortName: "Sun" },
] as const;

const ACCENT_PALETTES = [
  { bg: "var(--cs-soft-blue)", fg: "var(--cs-brand)" },
  { bg: "var(--cs-soft-violet)", fg: "var(--cs-violet)" },
  { bg: "var(--cs-soft-teal)", fg: "var(--cs-teal)" },
  { bg: "var(--cs-soft-amber)", fg: "var(--cs-amber)" },
  { bg: "var(--cs-soft-rose)", fg: "var(--cs-rose)" },
] as const;

function getPaletteForKey(key: string) {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return ACCENT_PALETTES[hash % ACCENT_PALETTES.length];
}

function formatDuration(startTime: string, endTime: string): string {
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  const totalMins = eh * 60 + em - (sh * 60 + sm);
  if (!Number.isFinite(totalMins) || totalMins <= 0) return "";
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

export function PublicTimetableView({
  slots,
  todayWeekday,
}: {
  slots: PublicCollegeSlot[];
  todayWeekday?: number;
}) {
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedGrade, setSelectedGrade] = useState<string>("ALL");
  const [selectedSubject, setSelectedSubject] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const currentWeekday = useMemo(
    () => (todayWeekday !== undefined ? todayWeekday : new Date().getDay()),
    [todayWeekday]
  );

  const grades = useMemo(() => {
    const set = new Set<string>();
    for (const s of slots) {
      if (s.grade) set.add(s.grade);
    }
    return Array.from(set).sort();
  }, [slots]);

  const subjects = useMemo(() => {
    const set = new Set<string>();
    for (const s of slots) {
      if (s.subject) set.add(s.subject);
    }
    return Array.from(set).sort();
  }, [slots]);

  const filteredSlots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return slots.filter((s) => {
      if (selectedGrade !== "ALL" && s.grade !== selectedGrade) return false;
      if (selectedSubject !== "ALL" && s.subject !== selectedSubject) return false;
      if (q) {
        const hay = `${s.className} ${s.grade} ${s.subject} ${s.teacherName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [slots, selectedGrade, selectedSubject, searchQuery]);

  const slotsByDay = useMemo(() => {
    const map: Record<number, PublicCollegeSlot[]> = {
      0: [],
      1: [],
      2: [],
      3: [],
      4: [],
      5: [],
      6: [],
    };
    for (const slot of filteredSlots) {
      map[slot.weekday]?.push(slot);
    }
    for (const d of Object.keys(map)) {
      map[Number(d)].sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    return map;
  }, [filteredSlots]);

  const timeBands = useMemo(() => {
    const unique = new Map<
      string,
      { id: string; startTime: string; endTime: string; duration: string }
    >();
    for (const s of filteredSlots) {
      const id = `${s.startTime}-${s.endTime}`;
      if (!unique.has(id)) {
        unique.set(id, {
          id,
          startTime: s.startTime,
          endTime: s.endTime,
          duration: formatDuration(s.startTime, s.endTime),
        });
      }
    }
    return Array.from(unique.values()).sort((a, b) => {
      const cmp = a.startTime.localeCompare(b.startTime);
      return cmp !== 0 ? cmp : a.endTime.localeCompare(b.endTime);
    });
  }, [filteredSlots]);

  if (slots.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-10 text-center text-sm text-[var(--cs-muted)]">
        No weekly timetable slots have been published for the active academic year yet.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toolbar: Search, Grade/Subject Filters, Grid/List Switcher */}
      <div className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-[var(--cs-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search class or teacher..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-[var(--cs-border)] bg-[var(--cs-bg)] text-sm text-[var(--cs-ink)] placeholder:text-[var(--cs-muted)] focus:outline-none focus:border-[var(--cs-brand)]"
            />
          </div>

          {grades.length > 0 && (
            <div className="inline-flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-[var(--cs-muted)]" />
              <select
                aria-label="Filter by grade"
                value={selectedGrade}
                onChange={(e) => setSelectedGrade(e.target.value)}
                className="h-10 px-3 rounded-xl border border-[var(--cs-border)] bg-[var(--cs-bg)] text-sm text-[var(--cs-ink)] focus:outline-none focus:border-[var(--cs-brand)]"
              >
                <option value="ALL">All Grades</option>
                {grades.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          )}

          {subjects.length > 0 && (
            <select
              aria-label="Filter by subject"
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="h-10 px-3 rounded-xl border border-[var(--cs-border)] bg-[var(--cs-bg)] text-sm text-[var(--cs-ink)] focus:outline-none focus:border-[var(--cs-brand)]"
            >
              <option value="ALL">All Subjects</option>
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center justify-between lg:justify-end gap-3">
          <span className="text-xs font-medium text-[var(--cs-muted)] tabular-nums">
            {filteredSlots.length} {filteredSlots.length === 1 ? "session" : "sessions"}
          </span>

          <div
            role="group"
            aria-label="Timetable view mode"
            className="inline-flex rounded-xl border border-[var(--cs-border)] bg-[var(--cs-bg)] p-1"
          >
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${viewMode === "grid"
                ? "bg-[var(--cs-brand)] text-white"
                : "text-[var(--cs-muted)] hover:text-[var(--cs-ink)]"
                }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Week Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${viewMode === "list"
                ? "bg-[var(--cs-brand)] text-white"
                : "text-[var(--cs-muted)] hover:text-[var(--cs-ink)]"
                }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Day List</span>
            </button>
          </div>
        </div>
      </div>

      {filteredSlots.length === 0 ? (
        <div className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-10 text-center space-y-2">
          <Calendar className="w-8 h-8 text-[var(--cs-muted)] mx-auto" />
          <p className="text-sm font-medium text-[var(--cs-ink)]">No matching classes found</p>
          <p className="text-xs text-[var(--cs-muted)]">
            Try clearing your search or selecting a different grade/subject filter.
          </p>
        </div>
      ) : viewMode === "grid" ? (
        /* TIME-WISE WEEKLY MATRIX (Sticky TIME column + Mon-Sun Day columns) */
        <div className="w-full border border-[var(--cs-border)] rounded-2xl bg-[var(--cs-surface)] overflow-hidden shadow-2xs">
          <div className="overflow-x-auto scroll-smooth">
            <table className="w-full text-left border-collapse table-fixed min-w-[880px] sm:min-w-0">
              <colgroup>
                <col className="w-[82px] sm:w-[92px]" />
                {WEEKDAY_ORDER.map((item) => (
                  <col
                    key={item.index}
                    className="w-[116px] sm:w-[calc((100%-92px)/7)]"
                  />
                ))}
              </colgroup>
              <thead>
                <tr className="border-b border-[var(--cs-border)] bg-[var(--cs-bg)]">
                  <th className="sticky left-0 z-20 bg-[var(--cs-bg)] p-2.5 border-r border-[var(--cs-border)] text-xs font-semibold uppercase tracking-wider text-[var(--cs-muted)] shadow-[3px_0_6px_rgba(0,0,0,0.05)]">
                    <div className="flex items-center justify-center sm:justify-start gap-1">
                      <Clock className="w-3.5 h-3.5 text-[var(--cs-brand)] shrink-0" />
                      <span className="text-[11px] font-bold">TIME</span>
                    </div>
                  </th>

                  {WEEKDAY_ORDER.map((item) => {
                    const count = slotsByDay[item.index]?.length || 0;
                    const isToday = currentWeekday === item.index;
                    return (
                      <th
                        key={item.index}
                        className={`p-2.5 border-r last:border-r-0 border-[var(--cs-border)] text-xs font-semibold overflow-hidden ${isToday
                          ? "bg-[var(--cs-soft-blue)] text-[var(--cs-brand)]"
                          : "text-[var(--cs-ink)]"
                          }`}
                      >
                        <div className="flex items-center justify-between gap-1 min-w-0">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="font-bold text-xs hidden xl:inline truncate">
                              {item.name}
                            </span>
                            <span className="font-bold text-xs xl:hidden">{item.shortName}</span>
                            {isToday && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-[var(--cs-brand)] shrink-0"
                                title="Today"
                              />
                            )}
                          </div>
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 tabular-nums ${isToday
                              ? "bg-[var(--cs-brand)] text-white"
                              : count > 0
                                ? "bg-[var(--cs-surface)] text-[var(--cs-ink)] border border-[var(--cs-border)]"
                                : "text-[var(--cs-muted)]"
                              }`}
                          >
                            {count}
                          </span>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody className="divide-y divide-[var(--cs-border)]">
                {timeBands.map((band) => (
                  <tr key={band.id} className="hover:bg-[var(--cs-bg)]/40 transition-colors">
                    {/* Sticky Time Column */}
                    <td className="sticky left-0 z-10 bg-[var(--cs-bg)] p-2.5 border-r border-[var(--cs-border)] align-top shadow-[3px_0_6px_rgba(0,0,0,0.05)]">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-semibold text-[11px] sm:text-xs text-[var(--cs-ink)] tabular-nums leading-tight">
                          {formatTimeDisplay(band.startTime)}
                        </span>
                        <span className="text-[10px] sm:text-[11px] text-[var(--cs-muted)] tabular-nums leading-tight">
                          {formatTimeDisplay(band.endTime)}
                        </span>
                        {band.duration && (
                          <span className="text-[9px] font-semibold text-[var(--cs-brand)] bg-[var(--cs-soft-blue)] px-1.5 py-0.5 rounded w-fit uppercase tracking-wider mt-1">
                            {band.duration}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Day Cells */}
                    {WEEKDAY_ORDER.map((item) => {
                      const cellSlots = filteredSlots.filter(
                        (s) =>
                          s.weekday === item.index &&
                          s.startTime === band.startTime &&
                          s.endTime === band.endTime
                      );
                      const isToday = currentWeekday === item.index;

                      return (
                        <td
                          key={item.index}
                          className={`p-1.5 sm:p-2 border-r last:border-r-0 border-[var(--cs-border)] align-top overflow-hidden ${isToday ? "bg-[var(--cs-soft-blue)]/25" : ""
                            }`}
                        >
                          {cellSlots.length > 0 ? (
                            <div className="flex flex-col gap-1.5">
                              {cellSlots.map((slot) => {
                                const palette = getPaletteForKey(slot.subject || slot.className);
                                return (
                                  <div
                                    key={slot.id}
                                    className="rounded-lg border border-[var(--cs-border)] p-2 space-y-1.5"
                                    style={{ backgroundColor: palette.bg }}
                                  >
                                    <h3 className="font-semibold text-xs text-[var(--cs-ink)] leading-snug">
                                      {slot.className}
                                    </h3>

                                    <div className="flex flex-wrap gap-1">
                                      {slot.grade && (
                                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--cs-surface)] text-[var(--cs-ink)] border border-[var(--cs-border)]">
                                          {slot.grade}
                                        </span>
                                      )}
                                      {slot.subject && (
                                        <span
                                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--cs-surface)]"
                                          style={{ color: palette.fg }}
                                        >
                                          {slot.subject}
                                        </span>
                                      )}
                                    </div>

                                    {slot.teacherName && (
                                      <p className="text-[10px] text-[var(--cs-muted)] inline-flex items-center gap-1">
                                        <User className="w-3 h-3 shrink-0" />
                                        <span className="truncate">{slot.teacherName}</span>
                                      </p>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="min-h-[54px] flex items-center justify-center text-xs text-[var(--cs-muted)]/50 select-none">
                              &mdash;
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Day List Agenda View */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {WEEKDAY_ORDER.map((item) => {
            const daySlots = slotsByDay[item.index] || [];
            if (daySlots.length === 0) return null;
            return (
              <section
                key={item.index}
                className="rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] overflow-hidden flex flex-col"
              >
                <div className="px-5 py-3.5 border-b border-[var(--cs-border)] bg-[var(--cs-bg)] flex items-center justify-between">
                  <h2 className="font-semibold text-base text-[var(--cs-ink)]">{item.name}</h2>
                  <span className="text-xs font-semibold text-[var(--cs-brand)] bg-[var(--cs-soft-blue)] px-2.5 py-0.5 rounded-full">
                    {daySlots.length} {daySlots.length === 1 ? "class" : "classes"}
                  </span>
                </div>

                <div className="divide-y divide-[var(--cs-border)]">
                  {daySlots.map((slot) => {
                    const palette = getPaletteForKey(slot.subject || slot.className);
                    return (
                      <div
                        key={slot.id}
                        className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold text-sm text-[var(--cs-ink)]">
                              {slot.className}
                            </h3>
                            {slot.grade && (
                              <span
                                className="text-[11px] font-medium px-2 py-0.5 rounded-full"
                                style={{ backgroundColor: palette.bg, color: palette.fg }}
                              >
                                {slot.grade}
                              </span>
                            )}
                          </div>
                          {slot.teacherName && (
                            <p className="text-xs text-[var(--cs-muted)] inline-flex items-center gap-1.5">
                              <User className="w-3.5 h-3.5 text-[var(--cs-teal)]" />
                              <span>{slot.teacherName}</span>
                            </p>
                          )}
                        </div>

                        <div
                          className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg tabular-nums shrink-0 self-start sm:self-center"
                          style={{ backgroundColor: palette.bg, color: palette.fg }}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>
                            {formatTimeDisplay(slot.startTime)} – {formatTimeDisplay(slot.endTime)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
