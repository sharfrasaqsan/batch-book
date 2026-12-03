import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { verifyApiAuth } from "@/lib/auth";
import { adminDb } from "@/lib/firebase-admin";
import { CreateStudentSchema } from "@/lib/students";
import { YEAR_COOKIE_NAME } from "@/lib/academic-year";
import { formatColomboPattern } from "@/lib/dates";
import { findEffectiveTermsForMonth } from "@/lib/classes";
import { generateFeeDocId } from "@/lib/fees";
import { recalculateClassSalary } from "@/lib/salary-recalc";
import { getServerCache, setServerCache, invalidateServerCachePrefix, getSafeApiError } from "@/lib/server-cache";
import { withFirestoreMetrics } from "@/lib/firestore-metrics";
import type { Student, ClassTerms } from "@/types";

async function backfillYearRoster(yearId: string) {
  const [rosterSnap, studentsSnap, classesSnap] = await Promise.all([
    adminDb.collection("years").doc(yearId).collection("roster").get(),
    adminDb.collection("students").where("active", "==", true).get(),
    adminDb.collection("years").doc(yearId).collection("classes").get(),
  ]);

  const enrolmentsSnapshots = await Promise.all(
    classesSnap.docs.map((classDoc) => classDoc.ref.collection("enrolments").get())
  );

  const studentSubjectsMap = new Map<string, Set<string>>();
  const studentClassNamesMap = new Map<string, Set<string>>();
  const studentClassCountMap = new Map<string, number>();

  classesSnap.docs.forEach((classDoc, idx) => {
    const classData = classDoc.data();
    const subject = (classData.subject || "").trim();
    const className = (classData.name || `${classData.grade || ""} ${subject}`.trim()).trim();
    const enrolmentsSnap = enrolmentsSnapshots[idx];
    enrolmentsSnap.forEach((enrolDoc) => {
      const studentId = enrolDoc.id;
      studentClassCountMap.set(studentId, (studentClassCountMap.get(studentId) || 0) + 1);
      if (subject) {
        if (!studentSubjectsMap.has(studentId)) studentSubjectsMap.set(studentId, new Set());
        studentSubjectsMap.get(studentId)!.add(subject);
      }
      if (className) {
        if (!studentClassNamesMap.has(studentId)) studentClassNamesMap.set(studentId, new Set());
        studentClassNamesMap.get(studentId)!.add(className);
      }
    });
  });

  const rosterGradeMap = new Map<string, string>();
  rosterSnap.forEach((doc) => {
    rosterGradeMap.set(doc.id, doc.data().grade || "");
  });

  const rosterRef = adminDb.collection("years").doc(yearId).collection("roster");
  let batch = adminDb.batch();
  let opCount = 0;

  for (const doc of studentsSnap.docs) {
    const data = doc.data();
    if (data.deleted === true) continue;
    if (data.deletedInYear && yearId && yearId >= data.deletedInYear) continue;
    if (data.active === false) continue;

    const studentGrade = rosterGradeMap.get(doc.id) || data.gradesByYear?.[yearId] || "Not Enrolled";
    const enrolledSubjects = Array.from(studentSubjectsMap.get(doc.id) || []).sort((a, b) => a.localeCompare(b));
    const classNames = Array.from(studentClassNamesMap.get(doc.id) || []).sort((a, b) => a.localeCompare(b));
    const classCount = studentClassCountMap.get(doc.id) || 0;
    const name = data.name || "";

    batch.set(
      rosterRef.doc(doc.id),
      {
        studentId: doc.id,
        studentName: name,
        nameLower: name.trim().toLowerCase(),
        grade: studentGrade,
        school: data.school || "",
        address: data.address || "",
        guardianName: data.guardianName || "",
        guardianPhone: data.guardianPhone || "",
        ...(data.studentPhone ? { studentPhone: data.studentPhone } : {}),
        joinedAt: data.joinedAt || data.createdAt || new Date().toISOString(),
        admissionFee: {
          amount: data.admissionFee?.amount ?? 0,
          status: data.admissionFee?.status ?? "unpaid",
          ...(data.admissionFee?.method ? { method: data.admissionFee.method } : {}),
          ...(data.admissionFee?.paidDate ? { paidDate: data.admissionFee.paidDate } : {}),
          ...(data.admissionFee?.receiptNo ? { receiptNo: data.admissionFee.receiptNo } : {}),
        },
        classCount,
        classNames,
        enrolledSubjects,
        active: true,
        status: "enrolled",
      },
      { merge: true }
    );
    opCount++;
    if (opCount >= 450) {
      await batch.commit();
      batch = adminDb.batch();
      opCount = 0;
    }
  }

  if (opCount > 0) {
    await batch.commit();
  }

  await adminDb.collection("years").doc(yearId).set({ rosterDenormalized: true }, { merge: true });
}

function mapRosterDocToStudent(doc: FirebaseFirestore.QueryDocumentSnapshot, yearId: string): Student & { grade: string; classCount?: number; classNames?: string[] } {
  const data = doc.data();
  const studentName = data.studentName || data.name || "";
  return {
    id: doc.id,
    name: studentName,
    school: data.school || "",
    address: data.address || "",
    guardianName: data.guardianName || "",
    guardianPhone: data.guardianPhone || "",
    studentPhone: data.studentPhone || undefined,
    joinedAt: data.joinedAt || data.createdAt || new Date().toISOString(),
    admissionFee: {
      amount: data.admissionFee?.amount ?? 0,
      status: data.admissionFee?.status ?? "unpaid",
      method: data.admissionFee?.method || undefined,
      paidDate: data.admissionFee?.paidDate || undefined,
      receiptNo: data.admissionFee?.receiptNo || undefined,
    },
    gradesByYear: { [yearId]: data.grade || "Not Enrolled" },
    grade: data.grade || "Not Enrolled",
    enrolledSubjects: Array.isArray(data.enrolledSubjects) ? data.enrolledSubjects : [],
    classCount: typeof data.classCount === "number" ? data.classCount : 0,
    classNames: Array.isArray(data.classNames) ? data.classNames : [],
    active: data.active !== false,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

/**
 * GET /api/owner/students
 * Cursor-paginated (50 per page) student list backed by years/{yearId}/roster.
 * Supports name prefix search (nameLower) and grade filter without scanning enrolments.
 */
export const GET = withFirestoreMetrics("GET /api/owner/students", async (request: NextRequest) => {
  const { errorResponse } = await verifyApiAuth(request, ["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const cookieYear = request.cookies.get(YEAR_COOKIE_NAME)?.value;
    const yearId = searchParams.get("yearId") || cookieYear || "2026";
    const search = (searchParams.get("search") || "").trim();
    const grade = (searchParams.get("grade") || "").trim();
    const cursor = (searchParams.get("cursor") || "").trim();
    const requestedLimit = parseInt(searchParams.get("limit") || "50", 10);
    const pageLimit = Math.min(50, Math.max(1, Number.isFinite(requestedLimit) && requestedLimit > 0 ? requestedLimit : 50));

    const cacheKey = `owner:students:${yearId}:${grade}:${search.toLowerCase()}:${cursor}:${pageLimit}`;
    const cached = getServerCache<{
      students: Array<Student & { grade: string }>;
      nextCursor: string | null;
      hasMore: boolean;
      limit: number;
      yearId: string;
    }>(cacheKey);
    if (cached) {
      return NextResponse.json(cached);
    }

    // Ensure roster has denormalized summary fields (cached per year)
    const denormKey = `roster:denorm:${yearId}`;
    if (!getServerCache<boolean>(denormKey)) {
      const yearDoc = await adminDb.collection("years").doc(yearId).get();
      if (!yearDoc.exists || !yearDoc.data()?.rosterDenormalized) {
        await backfillYearRoster(yearId);
      }
      setServerCache(denormKey, true, 10 * 60 * 1000);
    }

    const rosterRef = adminDb.collection("years").doc(yearId).collection("roster");
    let query: FirebaseFirestore.Query = rosterRef;

    if (grade && grade !== "all") {
      query = query.where("grade", "==", grade);
    }

    if (search) {
      const prefix = search.toLowerCase();
      query = query
        .where("nameLower", ">=", prefix)
        .where("nameLower", "<=", prefix + "\uf8ff");
    }

    query = query.orderBy("nameLower", "asc");

    if (cursor) {
      const cursorDoc = await rosterRef.doc(cursor).get();
      if (cursorDoc.exists) {
        query = query.startAfter(cursorDoc);
      }
    }

    let snap: FirebaseFirestore.QuerySnapshot;
    try {
      snap = await query.limit(pageLimit + 1).get();
    } catch (err: any) {
      if (err?.code === 9 || String(err?.message || "").includes("index")) {
        let fallbackQuery: FirebaseFirestore.Query = rosterRef.orderBy("nameLower", "asc");
        if (search) {
          const prefix = search.toLowerCase();
          fallbackQuery = fallbackQuery
            .where("nameLower", ">=", prefix)
            .where("nameLower", "<=", prefix + "\uf8ff");
        }
        snap = await fallbackQuery.limit(pageLimit + 1).get();
      } else {
        throw err;
      }
    }

    let docs = snap.docs;
    if (grade && grade !== "all") {
      docs = docs.filter((d) => (d.data().grade || "").toLowerCase() === grade.toLowerCase());
    }

    const hasMore = docs.length > pageLimit;
    const pageDocs = hasMore ? docs.slice(0, pageLimit) : docs;
    const students = pageDocs.map((doc) => mapRosterDocToStudent(doc, yearId));
    const nextCursor = hasMore && pageDocs.length > 0 ? pageDocs[pageDocs.length - 1].id : null;

    const payload = {
      students,
      nextCursor,
      hasMore,
      limit: pageLimit,
      yearId,
    };

    setServerCache(cacheKey, payload, 45 * 1000);
    return NextResponse.json(payload);
  } catch (error: any) {
    const { status, message } = getSafeApiError(error, "Failed to list students.");
    return NextResponse.json({ error: message }, { status });
  }
});

/**
 * POST /api/owner/students
 * Creates a permanent student record:
 * - joinedAt is set automatically on creation and is permanent
 * - admission fee defaults to unpaid for new students
 * - adds student to years/{year}/roster with selected grade
 */
export async function POST(request: NextRequest) {
  const { errorResponse } = await verifyApiAuth(request, ["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = CreateStudentSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || "Invalid student data.";
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }

    const {
      name,
      school,
      address,
      guardianName,
      guardianPhone,
      studentPhone,
      grade,
      yearId,
      admissionFee,
      enrolledClassIds,
    } = parsed.data;

    // 1. Permanent timestamp
    const now = new Date().toISOString();
    const newStudentRef = adminDb.collection("students").doc();
    const studentId = newStudentRef.id;

    const studentRecord: Record<string, any> = {
      id: studentId,
      name,
      school,
      address,
      guardianName,
      guardianPhone,
      joinedAt: now, // Permanent creation timestamp
      admissionFee: {
        amount: admissionFee.amount,
        status: admissionFee.status,
      },
      gradesByYear: {
        [yearId]: grade,
      },
      active: true,
      createdAt: now,
      updatedAt: now,
    };

    if (studentPhone) studentRecord.studentPhone = studentPhone;
    if (admissionFee.method) studentRecord.admissionFee.method = admissionFee.method;
    if (admissionFee.paidDate) studentRecord.admissionFee.paidDate = admissionFee.paidDate;
    if (admissionFee.receiptNo) studentRecord.admissionFee.receiptNo = admissionFee.receiptNo;

    // 2. Save in students collection
    await newStudentRef.set(studentRecord);

    // 3. Add to years/{year}/roster/{studentId}
    const rosterRef = adminDb
      .collection("years")
      .doc(yearId)
      .collection("roster")
      .doc(studentId);
    await rosterRef.set({
      studentId,
      studentName: name,
      nameLower: name.trim().toLowerCase(),
      grade,
      school: school || "",
      address: address || "",
      guardianName: guardianName || "",
      guardianPhone: guardianPhone || "",
      ...(studentPhone ? { studentPhone } : {}),
      joinedAt: now,
      admissionFee: studentRecord.admissionFee,
      classCount: 0,
      classNames: [],
      enrolledSubjects: [],
      active: true,
      status: "enrolled",
      createdAt: now,
    });

    // 4. Enroll student into selected classes if any
    let enrolledCount = 0;
    const enrolledClassNames: string[] = [];
    const enrolledSubjectsSet = new Set<string>();
    const currentMonth = formatColomboPattern(new Date(), "yyyy-MM");

    if (enrolledClassIds && Array.isArray(enrolledClassIds) && enrolledClassIds.length > 0) {
      for (const classId of enrolledClassIds) {
        const classRef = adminDb
          .collection("years")
          .doc(yearId)
          .collection("classes")
          .doc(classId);

        const classDoc = await classRef.get();
        if (!classDoc.exists) continue;

        const classData = classDoc.data()!;
        const cName = (classData.name || `${classData.grade || ""} ${classData.subject || ""}`).trim();
        if (cName) enrolledClassNames.push(cName);
        if (classData.subject) enrolledSubjectsSet.add(String(classData.subject).trim());

        // Add enrolment doc
        await classRef.collection("enrolments").doc(studentId).set({
          studentId,
          studentName: name,
          studentSchool: school || "",
          studentGrade: grade,
          joinedMonth: currentMonth,
          enrolledAt: now,
        });

        // Update class total enrolled count atomically without scanning enrolments
        await classRef.update({
          enrolledStudentCount: FieldValue.increment(1),
          studentCount: FieldValue.increment(1),
          updatedAt: now,
        });

        // Generate fee record for currentMonth if terms exist
        const termsHistory: ClassTerms[] =
          classData.termsHistory || (classData.currentTerms ? [classData.currentTerms] : []);
        if (termsHistory.length > 0) {
          let terms: ClassTerms;
          try {
            terms = findEffectiveTermsForMonth(termsHistory, currentMonth);
          } catch {
            terms = termsHistory[0];
          }

          const feeDocId = generateFeeDocId(studentId, classId, currentMonth);
          const feeDocRef = adminDb.collection("years").doc(yearId).collection("fees").doc(feeDocId);
          const existingFee = await feeDocRef.get();

          if (!existingFee.exists) {
            await feeDocRef.set({
              id: feeDocId,
              yearId,
              classId,
              className: classData.name || `${classData.grade} ${classData.subject}`,
              grade: classData.grade,
              subject: classData.subject,
              teacherId: classData.teacherId,
              teacherName: classData.teacherName || "",
              studentId,
              studentName: name,
              month: currentMonth,
              amount: terms.monthlyFee,
              teacherShare: terms.teacherSharePerStudent,
              status: "unpaid",
              createdAt: now,
              updatedAt: now,
            });
          }
        }

        // Recalculate teacher salary for this class
        if (classData.teacherId) {
          try {
            await recalculateClassSalary(yearId, classData.teacherId, classId, currentMonth);
          } catch (salaryErr) {
            console.warn("Salary recalc error on student create enrolment:", salaryErr);
          }
        }

        enrolledCount++;
      }
    }

    if (enrolledCount > 0) {
      await rosterRef.set(
        {
          classCount: enrolledCount,
          classNames: enrolledClassNames,
          enrolledSubjects: Array.from(enrolledSubjectsSet).sort((a, b) => a.localeCompare(b)),
        },
        { merge: true }
      );
    }

    invalidateServerCachePrefix("owner:students");
    invalidateServerCachePrefix("owner:dashboard");
    invalidateServerCachePrefix("fees_synced");

    const message =
      enrolledCount > 0
        ? `Student registered and enrolled in ${enrolledCount} class(es).`
        : "Student registered successfully.";

    return NextResponse.json(
      {
        student: { ...studentRecord, grade },
        enrolledCount,
        message,
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: "Failed to create student: " + (error?.message || "Unknown error") },
      { status: 500 }
    );
  }
}
