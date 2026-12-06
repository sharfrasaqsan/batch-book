import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { buildCsv, escapeCsvCell } from "@/lib/csv";
import { AuthError } from "@/lib/auth";

const mockRequireCollegeRole = vi.fn();
const mockResolveYear = vi.fn();
const mockCreateServerSupabase = vi.fn();

vi.mock("@/lib/auth", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth")>("@/lib/auth");
  return {
    ...actual,
    requireCollegeRole: (...args: any[]) => mockRequireCollegeRole(...args),
  };
});

vi.mock("@/lib/active-year", () => ({
  resolveCollegeYearRecord: (...args: any[]) => mockResolveYear(...args),
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: (...args: any[]) => mockCreateServerSupabase(...args),
}));

describe("Item 4: Owner CSV Data Export", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("buildCsv escapes quotes, commas, newlines, and neutralizes formula injection", () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell("+1234")).toBe("'+1234");
    expect(escapeCsvCell("Jane, Doe")).toBe('"Jane, Doe"');

    const csv = buildCsv(["Name", "Note"], [["Alice", "Paid, LKR 1,000"]]);
    expect(csv).toBe('Name,Note\r\nAlice,"Paid, LKR 1,000"\r\n');
  });

  it("refuses teachers (only owner can export)", async () => {
    mockRequireCollegeRole.mockRejectedValue(new AuthError(403, "Forbidden: owner role required."));
    const { GET } = await import("@/app/api/owner/export/route");
    const res = await GET(new NextRequest("http://localhost/api/owner/export?type=students&yearId=2026"));
    expect(res.status).toBe(403);
    expect(mockRequireCollegeRole).toHaveBeenCalledWith(["owner"]);
  });

  it("exports students, classes, enrolments, fees, and salaries for the chosen year as CSV", async () => {
    mockRequireCollegeRole.mockResolvedValue({
      userId: "u1",
      email: "owner@college.lk",
      collegeId: "col-1",
      role: "owner",
    });
    mockResolveYear.mockResolvedValue({ id: "yr-2026", label: "2026" });

    const sampleRows: Record<string, any[]> = {
      student_years: [
        {
          status: "active",
          grades: { name: "Grade 10" },
          students: {
            id: "st-1",
            full_name: "Nimali Perera",
            school: "Royal",
            guardian_name: "S. Perera",
            guardian_phone: "0771234567",
            phone: "",
            admission_amount: 1000,
            admission_status: "paid",
            admission_method: "cash",
            joined_at: "2026-01-10",
          },
        },
      ],
      classes: [
        {
          id: "cls-1",
          name: "Grade 10 Maths",
          grades: { name: "Grade 10" },
          subjects: { name: "Maths" },
          teachers: { full_name: "Mr. Silva" },
          created_at: "2026-01-01",
        },
      ],
      enrolments: [
        {
          id: "enr-1",
          joined_month: "2026-01-01",
          created_at: "2026-01-10",
          students: { full_name: "Nimali Perera", guardian_phone: "0771234567" },
          classes: { name: "Grade 10 Maths", year_id: "yr-2026" },
        },
      ],
      fee_records: [
        {
          id: "fee-1",
          month: "2026-12-01",
          amount: 2500,
          teacher_share: 2000,
          status: "paid",
          method: "cash",
          receipt_no: "R-1001",
          paid_at: "2026-12-02",
          students: { full_name: "Nimali Perera" },
          classes: { name: "Grade 10 Maths", year_id: "yr-2026" },
        },
      ],
      salary_records: [
        {
          id: "sal-1",
          month: "2026-12-01",
          student_count: 1,
          amount: 2000,
          required: 8,
          held: 8,
          status: "ready",
          teachers: { full_name: "Mr. Silva" },
          classes: { name: "Grade 10 Maths", year_id: "yr-2026" },
        },
      ],
    };

    mockCreateServerSupabase.mockResolvedValue({
      from: (table: string) => ({
        select: () => {
          const chain: any = {
            eq: () => chain,
            order: async () => ({ data: sampleRows[table] || [], error: null }),
          };
          return chain;
        },
      }),
    });

    const { GET } = await import("@/app/api/owner/export/route");

    for (const type of ["students", "classes", "enrolments", "fees", "salaries"]) {
      const res = await GET(
        new NextRequest(`http://localhost/api/owner/export?type=${type}&yearId=2026`)
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("text/csv");
      expect(res.headers.get("content-disposition")).toContain(`${type}-2026.csv`);
      const text = await res.text();
      expect(text.split("\r\n").length).toBeGreaterThanOrEqual(2);
    }
  });
});
