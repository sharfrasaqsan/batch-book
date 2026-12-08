import { describe, it, expect, vi } from "vitest";
import { CreateCollegeSchema, findOrCreateAuthUser } from "@/lib/platform";
import { CreateTeacherSchema } from "@/lib/teachers";

describe("Optional initial password provisioning", () => {
  it("CreateCollegeSchema accepts valid ownerPassword, empty string, or omitted, and rejects short passwords", () => {
    expect(
      CreateCollegeSchema.safeParse({
        name: "Test College",
        slug: "test-college",
        ownerFullName: "Test Owner",
        ownerEmail: "owner@test.lk",
        ownerPassword: "StrongPass123",
      }).success
    ).toBe(true);

    expect(
      CreateCollegeSchema.safeParse({
        name: "Test College",
        slug: "test-college",
        ownerFullName: "Test Owner",
        ownerEmail: "owner@test.lk",
        ownerPassword: "",
      }).success
    ).toBe(true);

    expect(
      CreateCollegeSchema.safeParse({
        name: "Test College",
        slug: "test-college",
        ownerFullName: "Test Owner",
        ownerEmail: "owner@test.lk",
        ownerPassword: "short",
      }).success
    ).toBe(false);
  });

  it("CreateTeacherSchema accepts optional password >= 6 chars or empty", () => {
    expect(
      CreateTeacherSchema.safeParse({
        name: "Jane Teacher",
        email: "jane@test.lk",
        phone: "0771234567",
        password: "Teacher123",
      }).success
    ).toBe(true);

    expect(
      CreateTeacherSchema.safeParse({
        name: "Jane Teacher",
        email: "jane@test.lk",
        phone: "0771234567",
        password: "",
      }).success
    ).toBe(true);
  });

  it("findOrCreateAuthUser sets password directly and skips resetPasswordForEmail when password is provided", async () => {
    const createUser = vi.fn().mockResolvedValue({ data: { user: { id: "u-1" } }, error: null });
    const resetPasswordForEmail = vi.fn().mockResolvedValue({ data: {}, error: null });
    const upsert = vi.fn().mockResolvedValue({ error: null });

    const mockAdmin = {
      auth: {
        admin: {
          listUsers: vi.fn().mockResolvedValue({ data: { users: [] }, error: null }),
          createUser,
        },
        resetPasswordForEmail,
      },
      from: vi.fn().mockReturnValue({ upsert }),
    } as any;

    const res = await findOrCreateAuthUser(
      mockAdmin,
      "newowner@test.lk",
      "New Owner",
      "http://localhost:3000",
      "SecretPass123"
    );

    expect(res).toEqual({ userId: "u-1", isNewUser: true });
    expect(createUser).toHaveBeenCalledWith({
      email: "newowner@test.lk",
      email_confirm: true,
      password: "SecretPass123",
      user_metadata: { full_name: "New Owner" },
    });
    expect(resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it("findOrCreateAuthUser sends resetPasswordForEmail when password is omitted", async () => {
    const createUser = vi.fn().mockResolvedValue({ data: { user: { id: "u-2" } }, error: null });
    const resetPasswordForEmail = vi.fn().mockResolvedValue({ data: {}, error: null });
    const upsert = vi.fn().mockResolvedValue({ error: null });

    const mockAdmin = {
      auth: {
        admin: {
          listUsers: vi.fn().mockResolvedValue({ data: { users: [] }, error: null }),
          createUser,
        },
        resetPasswordForEmail,
      },
      from: vi.fn().mockReturnValue({ upsert }),
    } as any;

    await findOrCreateAuthUser(
      mockAdmin,
      "inviteowner@test.lk",
      "Invite Owner",
      "http://localhost:3000"
    );

    expect(createUser).toHaveBeenCalledWith({
      email: "inviteowner@test.lk",
      email_confirm: true,
      user_metadata: { full_name: "Invite Owner" },
    });
    expect(resetPasswordForEmail).toHaveBeenCalledWith("inviteowner@test.lk", {
      redirectTo: "http://localhost:3000/reset-password",
    });
  });
});
