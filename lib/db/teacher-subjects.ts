import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Fetches assigned subject names grouped by teacher_id for a college.
 */
export async function getTeacherSubjectsMap(
  supabase: SupabaseClient,
  collegeId: string,
  teacherId?: string
): Promise<Map<string, string[]>> {
  let tsQuery = supabase
    .from("teacher_subjects")
    .select("teacher_id, subject_id")
    .eq("college_id", collegeId);

  if (teacherId) {
    tsQuery = tsQuery.eq("teacher_id", teacherId);
  }

  const [{ data: links }, { data: subjects }] = await Promise.all([
    tsQuery,
    supabase
      .from("subjects")
      .select("id, name")
      .eq("college_id", collegeId),
  ]);

  const subjectNameById = new Map<string, string>();
  for (const s of subjects || []) {
    subjectNameById.set(s.id, s.name);
  }

  const map = new Map<string, string[]>();
  for (const link of links || []) {
    const name = subjectNameById.get(link.subject_id);
    if (!name) continue;
    const list = map.get(link.teacher_id) || [];
    list.push(name);
    map.set(link.teacher_id, list);
  }

  return map;
}

/**
 * Replaces a teacher's assigned subjects in `teacher_subjects` based on subject names.
 * Returns the persisted subject names.
 */
export async function syncTeacherSubjects(
  supabase: SupabaseClient,
  collegeId: string,
  teacherId: string,
  subjectNames: string[]
): Promise<string[]> {
  const uniqueNames = Array.from(
    new Set(subjectNames.map((n) => n.trim()).filter(Boolean))
  );

  let matchedSubjects: Array<{ id: string; name: string }> = [];
  if (uniqueNames.length > 0) {
    const { data: subjectRows, error: subErr } = await supabase
      .from("subjects")
      .select("id, name")
      .eq("college_id", collegeId)
      .in("name", uniqueNames);

    if (subErr) {
      throw new Error(subErr.message);
    }
    matchedSubjects = subjectRows || [];
  }

  const { error: delErr } = await supabase
    .from("teacher_subjects")
    .delete()
    .eq("college_id", collegeId)
    .eq("teacher_id", teacherId);

  if (delErr) {
    throw new Error(delErr.message);
  }

  if (matchedSubjects.length > 0) {
    const rows = matchedSubjects.map((s) => ({
      college_id: collegeId,
      teacher_id: teacherId,
      subject_id: s.id,
    }));

    const { error: insErr } = await supabase
      .from("teacher_subjects")
      .insert(rows);

    if (insErr) {
      throw new Error(insErr.message);
    }
  }

  return matchedSubjects.map((s) => s.name);
}
