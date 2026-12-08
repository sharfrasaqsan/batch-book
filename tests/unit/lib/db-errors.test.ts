import { describe, it, expect } from "vitest";
import { friendlyDbError } from "@/lib/db/errors";

describe("friendlyDbError", () => {
  it("translates grade foreign key violation to a clear message", () => {
    const msg = friendlyDbError({
      code: "23503",
      message: 'update or delete on table "grades" violates foreign key constraint "classes_college_id_grade_id_fkey" on table "classes"',
    });
    expect(msg).toContain("Cannot delete this grade");
    expect(msg).not.toContain("fkey");
    expect(msg).not.toContain("violates");
  });

  it("translates subject, teacher, class, and student FK violations", () => {
    expect(friendlyDbError({ code: "23503", message: 'table "subjects" violates foreign key' })).toContain("subject");
    expect(friendlyDbError({ code: "23503", message: 'table "teachers" violates foreign key' })).toContain("teacher");
    expect(friendlyDbError({ code: "23503", message: 'table "classes" violates foreign key' })).toContain("class");
    expect(friendlyDbError({ code: "23503", message: 'table "students" violates foreign key' })).toContain("student");
  });

  it("translates unique constraint violations", () => {
    expect(friendlyDbError({ code: "23505", message: 'duplicate key value violates unique constraint "classes_..."' })).toContain("already exists");
    expect(friendlyDbError({ code: "23505", message: 'duplicate key value violates unique constraint "grades_..."' })).toContain("grade");
  });

  it("never leaks raw SQL constraint internals", () => {
    const msg = friendlyDbError({ message: 'relation "foo_bar" violates check constraint "chk_1"' }, "Something went wrong.");
    expect(msg).toBe("One or more entered values are outside the allowed range.");
  });
});
