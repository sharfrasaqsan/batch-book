import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types.ts";

export type TypedSupabaseClient = SupabaseClient<Database>;

export type AcademicYearRow = Database["public"]["Tables"]["academic_years"]["Row"];
export type GradeRow = Database["public"]["Tables"]["grades"]["Row"];
export type SubjectRow = Database["public"]["Tables"]["subjects"]["Row"];
export type TeacherRow = Database["public"]["Tables"]["teachers"]["Row"];
export type StudentRow = Database["public"]["Tables"]["students"]["Row"];
export type StudentYearRow = Database["public"]["Tables"]["student_years"]["Row"];
export type ClassRow = Database["public"]["Tables"]["classes"]["Row"];
export type ClassTermRow = Database["public"]["Tables"]["class_terms"]["Row"];
export type EnrolmentRow = Database["public"]["Tables"]["enrolments"]["Row"];

/**
 * Logs DB query count/latency in development so queries per screen stay small.
 */
export function logDbQuery(scope: string, details?: Record<string, unknown>) {
  if (process.env.NODE_ENV === "development") {
    console.info(`[db] ${scope}`, details ?? {});
  }
}

/**
 * Generates a short-lived signed URL for an object in the private `college-assets` bucket.
 */
export async function getSignedAssetUrl(
  supabase: SupabaseClient,
  path: string | null | undefined,
  expiresInSeconds = 3600
): Promise<string | null> {
  if (!path) return null;
  const { data } = await supabase.storage
    .from("college-assets")
    .createSignedUrl(path, expiresInSeconds);
  return data?.signedUrl ?? null;
}

/**
 * Converts a YYYY-MM string to the 1st of the month YYYY-MM-01 for Postgres `date` columns.
 */
export function monthKeyToDate(monthKey: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(monthKey)) return `${monthKey.slice(0, 7)}-01`;
  if (/^\d{4}-\d{2}$/.test(monthKey)) return `${monthKey}-01`;
  throw new Error(`Invalid month format: ${monthKey}`);
}

/**
 * Converts a Postgres `date` column (YYYY-MM-01) back to YYYY-MM.
 */
export function dateToMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}
