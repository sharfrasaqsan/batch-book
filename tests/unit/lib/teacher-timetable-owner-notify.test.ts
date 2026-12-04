import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockNotifyOwner = vi.fn().mockResolvedValue("notif-1");
const mockVerifyApiAuth = vi.fn();
const mockGetActiveYearId = vi.fn();
const mockRunTransaction = vi.fn();

const mockClassDoc = {
  exists: true,
  data: () => ({
    name: "Grade 8 Science",
    grade: "Grade 8",
    subject: "Science",
    teacherId: "teacher-perera",
    teacherName: "Mr Perera",
  }),
};

const mockSlotDoc = {
  exists: true,
  id: "slot-1",
  data: () => ({
    id: "slot-1",
    classId: "class-1",
    className: "Grade 8 Science",
    grade: "Grade 8",
    subject: "Science",
    teacherId: "teacher-perera",
    teacherName: "Mr Perera",
    weekday: 2,
    startTime: "16:00",
    endTime: "17:00",
    validFrom: "2027-01-01",
    validTo: "2027-12-31",
  }),
};

const mockBatch = {
  delete: vi.fn(),
  commit: vi.fn().mockResolvedValue(undefined),
};

const mockDocRef = {
  id: "slot-new-1",
  get: vi.fn(async () => mockSlotDoc),
  delete: vi.fn(async () => undefined),
};

function makeCollectionChain(): any {
  return {
    doc: vi.fn((id?: string) => {
      if (id === "class-1") {
        return { get: vi.fn(async () => mockClassDoc) };
      }
      return mockDocRef;
    }),
    where: vi.fn(() => ({
      get: vi.fn(async () => ({
        forEach: (cb: any) => cb({ ref: { id: "s1" }, data: () => ({ date: "2099-01-05", status: "scheduled" }) }),
      })),
    })),
    get: vi.fn(async () => ({ forEach: () => {} })),
  };
}

vi.mock("@/lib/auth", () => ({
  verifyApiAuth: (...args: any[]) => mockVerifyApiAuth(...args),
}));

vi.mock("@/lib/active-year", () => ({
  getActiveYearId: (...args: any[]) => mockGetActiveYearId(...args),
  resolveActiveYearId: vi.fn(async () => "2027"),
}));

vi.mock("@/lib/notifications", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/notifications")>();
  return {
    ...actual,
    notifyOwnerTeacherTimetableChange: (...args: any[]) => mockNotifyOwner(...args),
  };
});

vi.mock("@/lib/firebase-admin", () => ({
  adminDb: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        collection: vi.fn(() => makeCollectionChain()),
      })),
    })),
    batch: vi.fn(() => mockBatch),
    runTransaction: (...args: any[]) => mockRunTransaction(...args),
  },
  adminMessaging: { sendEachForMulticast: vi.fn() },
  adminAuth: { getUserByEmail: vi.fn() },
}));

describe("Teacher timetable actions notify owner (1 notification per action)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockVerifyApiAuth.mockResolvedValue({
      user: { uid: "teacher-perera", role: "teacher", displayName: "Mr Perera" },
      errorResponse: null,
    });
    mockGetActiveYearId.mockResolvedValue({ yearId: "2027" });
    mockRunTransaction.mockImplementation(async (fn: any) => {
      const tx = {
        get: vi.fn(async (ref: any) => {
          if (ref === mockDocRef) return mockSlotDoc;
          return { forEach: () => {} };
        }),
        set: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      };
      return await fn(tx);
    });
  });

  it("notifies owner once when teacher creates a slot", async () => {
    const { POST } = await import("@/app/api/teacher/timetable/slots/route");
    const req = new NextRequest("http://localhost:3000/api/teacher/timetable/slots", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        classId: "class-1",
        weekday: 2,
        startTime: "16:00",
        endTime: "17:00",
        validFrom: "2027-01-01",
        validTo: "2027-12-31",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    expect(mockNotifyOwner).toHaveBeenCalledTimes(1);
    expect(mockNotifyOwner).toHaveBeenCalledWith({
      teacherId: "teacher-perera",
      teacherName: "Mr Perera",
      action: "created",
      className: "Grade 8 Science",
      weekday: 2,
      startTime: "16:00",
      endTime: "17:00",
    });
  });

  it("notifies owner once when teacher updates a slot", async () => {
    const { PUT } = await import("@/app/api/teacher/timetable/slots/[id]/route");
    const req = new NextRequest("http://localhost:3000/api/teacher/timetable/slots/slot-1", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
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
    expect(mockNotifyOwner).toHaveBeenCalledTimes(1);
    expect(mockNotifyOwner).toHaveBeenCalledWith({
      teacherId: "teacher-perera",
      teacherName: "Mr Perera",
      action: "updated",
      className: "Grade 8 Science",
      weekday: 2,
      startTime: "16:00",
      endTime: "17:00",
    });
  });

  it("notifies owner once when teacher deletes a slot", async () => {
    const { DELETE } = await import("@/app/api/teacher/timetable/slots/[id]/route");
    const req = new NextRequest("http://localhost:3000/api/teacher/timetable/slots/slot-1", {
      method: "DELETE",
    });

    const res = await DELETE(req, { params: Promise.resolve({ id: "slot-1" }) });
    expect(res.status).toBe(200);
    expect(mockNotifyOwner).toHaveBeenCalledTimes(1);
    expect(mockNotifyOwner).toHaveBeenCalledWith({
      teacherId: "teacher-perera",
      teacherName: "Mr Perera",
      action: "deleted",
      className: "Grade 8 Science",
      weekday: 2,
      startTime: "16:00",
      endTime: "17:00",
    });
  });
});
