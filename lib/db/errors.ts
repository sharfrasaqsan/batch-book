export interface DbLikeError {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}

/**
 * Translates raw Postgres / PostgREST errors into clear, customer-friendly messages.
 */
export function friendlyDbError(
  err: DbLikeError | null | undefined,
  fallback = "Unable to complete this action. Please try again."
): string {
  if (!err) return fallback;

  const code = err.code || "";
  const raw = `${err.message || ""} ${err.details || ""}`.toLowerCase();

  // Foreign key violation (23503)
  if (code === "23503" || raw.includes("violates foreign key constraint")) {
    if (raw.includes("grade_id") || raw.includes('table "grades"')) {
      return "Cannot delete this grade because it is currently used by existing classes or students. Remove or reassign them first, or hide the grade instead.";
    }
    if (raw.includes("subject_id") || raw.includes('table "subjects"')) {
      return "Cannot delete this subject because it is currently used by existing classes or teachers. Remove or reassign them first, or hide the subject instead.";
    }
    if (raw.includes("teacher_id") || raw.includes('table "teachers"')) {
      return "Cannot delete this teacher because they have assigned classes, sessions, or salary records. Deactivate them instead.";
    }
    if (raw.includes("class_id") || raw.includes('table "classes"')) {
      return "Cannot delete this class because it has enrolled students, timetable sessions, fee records, or salary records.";
    }
    if (raw.includes("student_id") || raw.includes('table "students"')) {
      return "Cannot delete this student because they have class enrolments or fee records.";
    }
    if (raw.includes("year_id") || raw.includes('table "academic_years"')) {
      return "Cannot delete this academic year because classes or student records exist under it.";
    }
    return "This record cannot be deleted or changed because other records depend on it.";
  }

  // Unique constraint violation (23505)
  if (code === "23505" || raw.includes("duplicate key value violates unique constraint")) {
    if (raw.includes("grades")) {
      return "A grade with this name or number already exists.";
    }
    if (raw.includes("subjects")) {
      return "A subject with this name already exists.";
    }
    if (raw.includes("classes")) {
      return "A class for this grade and subject already exists in this academic year.";
    }
    if (raw.includes("slug")) {
      return "This college slug is already in use. Please choose a different one.";
    }
    if (raw.includes("email")) {
      return "An account with this email address already exists.";
    }
    return "A record with these details already exists.";
  }

  // Check constraint violation (23514)
  if (code === "23514" || raw.includes("violates check constraint")) {
    return "One or more entered values are outside the allowed range.";
  }

  // Invalid UUID / input syntax (22P02)
  if (code === "22P02" || raw.includes("invalid input syntax")) {
    return "Invalid input format.";
  }

  // Never leak raw SQL/table/constraint internals to end users
  if (
    raw.includes("violates ") ||
    raw.includes("constraint ") ||
    raw.includes('relation "') ||
    raw.includes('column "') ||
    raw.includes("pg_")
  ) {
    return fallback;
  }

  return err.message || fallback;
}
