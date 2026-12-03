import { adminDb } from "./firebase-admin";
import { findEffectiveTermsForMonth } from "./classes";
import { generateFeeDocId, shouldGenerateFeeForStudent } from "./fees";
import type { ClassTerms, FeeRecord } from "@/types";

async function commitFeeDocsInBatches(
  feesCollection: FirebaseFirestore.CollectionReference,
  docs: Array<{ id: string; payload: Record<string, unknown> }>
): Promise<number> {
  if (docs.length === 0) return 0;
  let written = 0;
  const CHUNK_SIZE = 450;
  for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
    const chunk = docs.slice(i, i + CHUNK_SIZE);
    const batch = adminDb.batch();
    for (const item of chunk) {
      batch.set(feesCollection.doc(item.id), item.payload);
      written++;
    }
    await batch.commit();
  }
  return written;
}

/**
 * Ensures fee records exist for a single class and month.
 * Returns the list of fee records (existing + newly generated) for that class and month.
 */
export async function ensureClassFeesForMonth(
  yearId: string,
  classId: string,
  month: string,
  classDataOverride?: Record<string, any>
): Promise<FeeRecord[]> {
  const feesCollection = adminDb.collection("years").doc(yearId).collection("fees");
  const classRef = adminDb.collection("years").doc(yearId).collection("classes").doc(classId);

  const [existingSnap, enrolmentsSnap, classDoc] = await Promise.all([
    feesCollection.where("classId", "==", classId).where("month", "==", month).get(),
    classRef.collection("enrolments").get(),
    classDataOverride ? Promise.resolve(null) : classRef.get(),
  ]);

  const classData = classDataOverride || (classDoc?.exists ? classDoc.data() : null);
  const existingMap = new Map<string, FeeRecord>();
  const existingIds = new Set<string>();

  existingSnap.docs.forEach((doc) => {
    existingIds.add(doc.id);
    const data = doc.data();
    existingMap.set(doc.id, {
      id: doc.id,
      yearId: data.yearId || yearId,
      classId: data.classId || classId,
      studentId: data.studentId || "",
      studentName: data.studentName || "",
      month: data.month || month,
      amount: data.amount ?? 0,
      paidAmount: data.paidAmount ?? 0,
      teacherShare: data.teacherShare ?? 0,
      status: data.status || "unpaid",
    });
  });

  if (!classData || enrolmentsSnap.empty) {
    return Array.from(existingMap.values());
  }

  const termsHistory: ClassTerms[] =
    classData.termsHistory || (classData.currentTerms ? [classData.currentTerms] : []);
  if (termsHistory.length === 0) {
    return Array.from(existingMap.values());
  }

  let effectiveTerms: ClassTerms;
  try {
    effectiveTerms = findEffectiveTermsForMonth(termsHistory, month);
  } catch {
    effectiveTerms = classData.currentTerms || termsHistory[0];
  }

  const now = new Date().toISOString();
  const toWrite: Array<{ id: string; payload: Record<string, unknown> }> = [];

  for (const enrDoc of enrolmentsSnap.docs) {
    const enr = enrDoc.data();
    const studentId = enr.studentId || enrDoc.id;
    const joinedMonth = enr.joinedMonth || `${yearId}-01`;
    if (!shouldGenerateFeeForStudent(joinedMonth, month)) continue;

    const canonicalDocId = generateFeeDocId(studentId, classId, month);
    const legacyDocId = `${classId}_${studentId}_${month}`;
    if (existingIds.has(canonicalDocId) || existingIds.has(legacyDocId)) continue;

    const newFeeRecord: FeeRecord = {
      id: canonicalDocId,
      yearId,
      classId,
      studentId,
      studentName: enr.studentName || "Student",
      month,
      amount: effectiveTerms.monthlyFee,
      teacherShare: effectiveTerms.teacherSharePerStudent,
      status: "unpaid",
    };

    const payload = {
      ...newFeeRecord,
      className: classData.name || `${classData.grade} ${classData.subject}`,
      grade: classData.grade,
      subject: classData.subject,
      teacherId: classData.teacherId,
      teacherName: classData.teacherName || "",
      createdAt: now,
      updatedAt: now,
    };

    toWrite.push({ id: canonicalDocId, payload });
    existingIds.add(canonicalDocId);
    existingMap.set(canonicalDocId, newFeeRecord);
  }

  await commitFeeDocsInBatches(feesCollection, toWrite);
  return Array.from(existingMap.values());
}

/**
 * Generates missing monthly fee records for all active classes and enrolments in a year & month.
 * Called by daily cron on the 1st of the month and on manual owner Sync Fees.
 */
export async function generateAllClassesFeesForMonth(
  yearId: string,
  month: string
): Promise<{ createdCount: number; existingCount: number }> {
  const feesCollection = adminDb.collection("years").doc(yearId).collection("fees");

  const [classesSnap, existingFeesSnap] = await Promise.all([
    adminDb
      .collection("years")
      .doc(yearId)
      .collection("classes")
      .where("active", "!=", false)
      .get(),
    feesCollection.where("month", "==", month).get(),
  ]);

  const existingFeeDocIds = new Set<string>();
  existingFeesSnap.docs.forEach((doc) => existingFeeDocIds.add(doc.id));

  const enrolmentsSnapshots = await Promise.all(
    classesSnap.docs.map((classDoc) => classDoc.ref.collection("enrolments").get())
  );

  const now = new Date().toISOString();
  const toWrite: Array<{ id: string; payload: Record<string, unknown> }> = [];

  classesSnap.docs.forEach((classDoc, idx) => {
    const classData = classDoc.data();
    const enrolmentsSnap = enrolmentsSnapshots[idx];
    if (enrolmentsSnap.empty) return;

    const termsHistory: ClassTerms[] =
      classData.termsHistory || (classData.currentTerms ? [classData.currentTerms] : []);
    if (termsHistory.length === 0) return;

    let effectiveTerms: ClassTerms;
    try {
      effectiveTerms = findEffectiveTermsForMonth(termsHistory, month);
    } catch {
      effectiveTerms = classData.currentTerms || termsHistory[0];
    }

    for (const enrDoc of enrolmentsSnap.docs) {
      const enr = enrDoc.data();
      const studentId = enr.studentId || enrDoc.id;
      const joinedMonth = enr.joinedMonth || `${yearId}-01`;
      if (!shouldGenerateFeeForStudent(joinedMonth, month)) continue;

      const canonicalDocId = generateFeeDocId(studentId, classDoc.id, month);
      const legacyDocId = `${classDoc.id}_${studentId}_${month}`;
      if (existingFeeDocIds.has(canonicalDocId) || existingFeeDocIds.has(legacyDocId)) continue;

      const payload = {
        id: canonicalDocId,
        yearId,
        classId: classDoc.id,
        studentId,
        studentName: enr.studentName || "Student",
        month,
        amount: effectiveTerms.monthlyFee,
        teacherShare: effectiveTerms.teacherSharePerStudent,
        status: "unpaid",
        className: classData.name || `${classData.grade} ${classData.subject}`,
        grade: classData.grade,
        subject: classData.subject,
        teacherId: classData.teacherId,
        teacherName: classData.teacherName || "",
        createdAt: now,
        updatedAt: now,
      };

      toWrite.push({ id: canonicalDocId, payload });
      existingFeeDocIds.add(canonicalDocId);
    }
  });

  const createdCount = await commitFeeDocsInBatches(feesCollection, toWrite);
  return { createdCount, existingCount: existingFeesSnap.size };
}
