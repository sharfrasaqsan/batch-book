import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockNotifyCollegeOwners = vi.fn().mockResolvedValue(1);
const mockRequireCollegeRole = vi.fn();
const mockRpc = vi.fn();

vi.mock("@/lib/auth", () => ({
  AuthError: class AuthError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  },
  requireCollegeRole: (...args: any[]) => mockRequireCollegeRole(...args),
}));

vi.mock("@/lib/db/notifications", () => ({
  notifyCollegeOwners: (...args: any[]) => mockNotifyCollegeOwners(...args),
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    rpc: (...args: any[]) => mockRpc(...args),
    from: () => {
      const api: any = {
        select() { return api; },
        delete() { return api; },
        eq() { return api; },
        gte() { return api; },
        maybeSingle: async () => ({
          data: {
            id: "slot-1",
            weekday: 2,
            start_time: "16:00",
            end_time: "17:00",
            name: "Grade 8 Science",
            teachers: { full_name: "Mr Perera" },
            classes: {
              name: "Grade 8 Science",
              teacher_id: "teacher-perera",
              teachers: { full_name: "Mr Perera" },
            },
          },
          error: null,
        }),
        then(resolve: any) {
          resolve({ data: null, error: null });
        },
      };
      return api;
    },
  }),
}));

import { POST } from "@/app/api/teacher/timetable/slots/route";
import { PUT, DELETE } from "@/app/api/teacher/timetable/slots/[id]/route";

describe("Teacher timetable actions notify owner (1 notification per action)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireCollegeRole.mockResolvedValue({
      userId: "user-perera",
      collegeId: "col-1",
      role: "teacher",
      teacherId: "teacher-perera",
    });
    mockRpc.mockResolvedValue({
      data: { ok: true, slot_id: "slot-new-1", sessions_created: 4 },
      error: null,
    });
  });

  it("notifies owner once when teacher creates a slot", async () => {
    const req = new NextRequest("http://localhost:3000/api/teacher/timetable/slots", {
      method: "POST",
      body: JSON.stringify({
        yearId: "2027",
        classId: "11111111-1111-1111-1111-111111111111",
        weekday: 2,
        startTime: "16:00",
        endTime: "17:00",
        validFrom: "2027-01-01",
        validTo: "2027-12-31",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    expect(mockNotifyCollegeOwners).toHaveBeenCalledTimes(1);
    const [collegeId, title, body] = mockNotifyCollegeOwners.mock.calls[0];
    expect(collegeId).toBe("col-1");
    expect(title).toContain("Added");
    expect(body).toContain("Mr Perera");
  });

  it("notifies owner once when teacher updates a slot", async () => {
    const req = new NextRequest("http://localhost:3000/api/teacher/timetable/slots/slot-1", {
      method: "PUT",
      body: JSON.stringify({
        weekday: 2,
        startTime: "16:00",
        endTime: "17:00",
        validFrom: "2027-01-01",
        validTo: "2027-12-31",
      }),
    });

    const res = await PUT(req, { params: Promise.resolve({ id: "slot-1" }) });
    expect(res.status).toBe(200);
    expect(mockNotifyCollegeOwners).toHaveBeenCalledTimes(1);
    const [collegeId, title, body] = mockNotifyCollegeOwners.mock.calls[0];
    expect(collegeId).toBe("col-1");
    expect(title).toContain("Updated");
    expect(body).toContain("Mr Perera");
  });

  it("notifies owner once when teacher deletes a slot", async () => {
    const req = new NextRequest("http://localhost:3000/api/teacher/timetable/slots/slot-1", {
      method: "DELETE",
    });

    const res = await DELETE(req, { params: Promise.resolve({ id: "slot-1" }) });
    expect(res.status).toBe(200);
    expect(mockNotifyCollegeOwners).toHaveBeenCalledTimes(1);
    const [collegeId, title, body] = mockNotifyCollegeOwners.mock.calls[0];
    expect(collegeId).toBe("col-1");
    expect(title).toContain("Deleted");
    expect(body).toContain("Mr Perera");
  });
});
