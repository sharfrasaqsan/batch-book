import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockRequireCollegeRole, mockCreateServerSupabaseClient } = vi.hoisted(() => ({
  mockRequireCollegeRole: vi.fn(),
  mockCreateServerSupabaseClient: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  AuthError: class AuthError extends Error {
    status: number;
    constructor(message: string, status = 401) {
      super(message);
      this.status = status;
    }
  },
  requireCollegeRole: mockRequireCollegeRole,
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: mockCreateServerSupabaseClient,
}));

import { GET } from "@/app/api/teacher/today/route";

describe("GET /api/teacher/today", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns empty arrays and default teacherName when ctx.teacherId is null", async () => {
    mockRequireCollegeRole.mockResolvedValue({
      userId: "u1",
      collegeId: "col-1",
      role: "owner",
      teacherId: null,
    });

    mockCreateServerSupabaseClient.mockResolvedValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { timezone: "Asia/Colombo" }, error: null }),
          }),
        }),
      }),
    });

    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.teacherName).toBe("Teacher");
    expect(body.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(body.unmarkedUrgent).toEqual([]);
    expect(body.todaySessions).toEqual([]);
    expect(body.upcomingSessions).toEqual([]);
  });

  it("returns unmarkedUrgent, todaySessions, upcomingSessions, teacherName, and markingDetails", async () => {
    mockRequireCollegeRole.mockResolvedValue({
      userId: "u2",
      collegeId: "col-1",
      role: "teacher",
      teacherId: "t-1",
    });

    const urgentRow = {
      id: "s-urgent",
      class_id: "c-1",
      teacher_id: "t-1",
      slot_id: "slot-1",
      session_date: "2020-01-01",
      start_time: "08:00:00",
      end_time: "10:00:00",
      type: "regular",
      status: "scheduled",
      counts_for_month: "2020-01-01",
      marked_at: null,
      classes: { name: "Grade 10 Math", grades: { name: "Grade 10" }, subjects: { name: "Math" } },
    };

    const todayRow = {
      id: "s-today",
      class_id: "c-1",
      teacher_id: "t-1",
      slot_id: "slot-1",
      session_date: "2026-12-10",
      start_time: "14:00:00",
      end_time: "16:00:00",
      type: "regular",
      status: "not_completed",
      counts_for_month: "2026-12-01",
      marked_at: null,
      classes: { name: "Grade 10 Math", grades: { name: "Grade 10" }, subjects: { name: "Math" } },
    };

    const upcomingRow = {
      id: "s-up",
      class_id: "c-1",
      teacher_id: "t-1",
      slot_id: "slot-1",
      session_date: "2099-01-01",
      start_time: "09:00:00",
      end_time: "11:00:00",
      type: "makeup",
      status: "scheduled",
      counts_for_month: "2099-01-01",
      marked_at: null,
      classes: { name: "Grade 10 Math", grades: { name: "Grade 10" }, subjects: { name: "Math" } },
    };

    mockCreateServerSupabaseClient.mockResolvedValue({
      from: (table: string) => {
        if (table === "colleges") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { timezone: "Asia/Colombo" }, error: null }),
              }),
            }),
          };
        }
        if (table === "teachers") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({ data: { full_name: "Ms. Perera" }, error: null }),
                }),
              }),
            }),
          };
        }
        if (table === "sessions") {
          return {
            select: () => {
              let mode: "urgent" | "today" | "upcoming" = "today";
              const chain: any = {
                eq: (_col: string, val: unknown) => {
                  if (_col === "session_date") mode = "today";
                  if (_col === "status" && val === "scheduled") {
                    // differentiated by lt/gt
                  }
                  return chain;
                },
                lt: () => {
                  mode = "urgent";
                  return chain;
                },
                gt: () => {
                  mode = "upcoming";
                  return chain;
                },
                order: () => chain,
                limit: async () => {
                  if (mode === "urgent") return { data: [urgentRow], error: null };
                  if (mode === "upcoming") return { data: [upcomingRow], error: null };
                  return { data: [], error: null };
                },
                then: (resolve: (v: unknown) => void) =>
                  resolve({ data: mode === "today" ? [todayRow] : [], error: null }),
              };
              return chain;
            },
          };
        }
        throw new Error(`Unexpected table: ${table}`);
      },
    });

    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.teacherName).toBe("Ms. Perera");
    expect(body.unmarkedUrgent).toHaveLength(1);
    expect(body.unmarkedUrgent[0].id).toBe("s-urgent");
    expect(body.unmarkedUrgent[0].locked).toBe(true);
    expect(body.unmarkedUrgent[0].markingDetails.isPastWindow).toBe(true);

    expect(body.todaySessions).toHaveLength(1);
    expect(body.todaySessions[0].id).toBe("s-today");
    expect(body.todaySessions[0].status).toBe("notCompleted");
    expect(body.todaySessions[0].countsForMonth).toBe("2026-12");

    expect(body.upcomingSessions).toHaveLength(1);
    expect(body.upcomingSessions[0].id).toBe("s-up");
    expect(body.upcomingSessions[0].markingDetails.isBeforeWindow).toBe(true);
  });
});
