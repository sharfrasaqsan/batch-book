import { describe, it, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";

const PROJECT_ID = "tutorial-college-rules-test";
const OWNER_UID = "owner-1";
const TEACHER_A_UID = "teacher-a";
const TEACHER_B_UID = "teacher-b";

/**
 * Every Firestore collection referenced anywhere in the codebase.
 * Any newly added collection without a matching rule in firestore.rules
 * will fail the owner/deny verification below.
 */
const ALL_CODEBASE_COLLECTIONS = [
  "settings",
  "users",
  "teachers",
  "students",
  "finished",
  "years",
  "roster",
  "classes",
  "terms",
  "enrolments",
  "slots",
  "timetableSlots",
  "sessions",
  "requests",
  "correctionRequests",
  "fees",
  "salaries",
  "invoices",
  "auditLog",
  "counters",
  "notifications",
  "fcmTokens",
  "contact_messages",
  "mail",
] as const;

let testEnv: RulesTestEnvironment;

describe("Firestore Security Rules (Emulator)", () => {
  before(async () => {
    const rules = fs.readFileSync(path.resolve(process.cwd(), "firestore.rules"), "utf8");
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: { rules },
    });
  });

  after(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await setDoc(doc(db, "settings/college"), { name: "Test College" });
      await setDoc(doc(db, `users/${OWNER_UID}`), { role: "owner" });
      await setDoc(doc(db, `users/${TEACHER_A_UID}`), { role: "teacher" });
      await setDoc(doc(db, `teachers/${TEACHER_A_UID}`), { name: "Teacher A" });
      await setDoc(doc(db, `teachers/${TEACHER_B_UID}`), { name: "Teacher B" });
      await setDoc(doc(db, "students/stu-1"), { name: "Student 1", joinedAt: "2027-01-01T00:00:00Z" });
      await setDoc(doc(db, "finished/stu-grad"), { name: "Graduated Student" });
      await setDoc(doc(db, "years/2027"), { status: "active" });
      await setDoc(doc(db, "years/2027/roster/stu-1"), { studentName: "Student 1", grade: "Grade 07" });
      await setDoc(doc(db, "years/2027/classes/cls-a"), { teacherId: TEACHER_A_UID, name: "Grade 07 Science" });
      await setDoc(doc(db, "years/2027/classes/cls-b"), { teacherId: TEACHER_B_UID, name: "Grade 08 Maths" });
      await setDoc(doc(db, "years/2027/classes/cls-a/terms/t1"), { monthlyFee: 3000 });
      await setDoc(doc(db, "years/2027/classes/cls-a/enrolments/stu-1"), { studentName: "Student 1" });
      await setDoc(doc(db, "years/2027/classes/cls-b/enrolments/stu-1"), { studentName: "Student 1" });
      await setDoc(doc(db, "years/2027/slots/slot-a"), { teacherId: TEACHER_A_UID, classId: "cls-a" });
      await setDoc(doc(db, "years/2027/slots/slot-b"), { teacherId: TEACHER_B_UID, classId: "cls-b" });
      await setDoc(doc(db, "years/2027/timetableSlots/ts-a"), { teacherId: TEACHER_A_UID });
      await setDoc(doc(db, "years/2027/sessions/sess-a"), { teacherId: TEACHER_A_UID, status: "scheduled" });
      await setDoc(doc(db, "years/2027/sessions/sess-b"), { teacherId: TEACHER_B_UID, status: "scheduled" });
      await setDoc(doc(db, "years/2027/requests/req-a"), { teacherId: TEACHER_A_UID });
      await setDoc(doc(db, "years/2027/correctionRequests/creq-a"), { teacherId: TEACHER_A_UID });
      await setDoc(doc(db, "years/2027/fees/fee-1"), { studentId: "stu-1", amount: 3000 });
      await setDoc(doc(db, "years/2027/salaries/sal-a"), { teacherId: TEACHER_A_UID, amount: 15000 });
      await setDoc(doc(db, "years/2027/salaries/sal-b"), { teacherId: TEACHER_B_UID, amount: 18000 });
      await setDoc(doc(db, "years/2027/invoices/inv-a"), { teacherId: TEACHER_A_UID, totalAmount: 15000 });
      await setDoc(doc(db, "years/2027/invoices/inv-b"), { teacherId: TEACHER_B_UID, totalAmount: 18000 });
      await setDoc(doc(db, "years/2027/auditLog/log-1"), { action: "init" });
      await setDoc(doc(db, "years/2027/counters/receipts"), { lastNumber: 1 });
      await setDoc(doc(db, "notifications/notif-a"), { userId: TEACHER_A_UID, title: "Hello A" });
      await setDoc(doc(db, "notifications/notif-b"), { userId: TEACHER_B_UID, title: "Hello B" });
      await setDoc(doc(db, "fcmTokens/tok-1"), { userId: OWNER_UID, token: "abc" });
      await setDoc(doc(db, "contact_messages/msg-1"), { name: "Parent" });
      await setDoc(doc(db, "mail/mail-1"), { to: "a@b.com" });
    });
  });

  it("logged-out users cannot read or write anything", async () => {
    const unauthDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(unauthDb, "settings/college")));
    await assertFails(getDoc(doc(unauthDb, "teachers/teacher-a")));
    await assertFails(getDoc(doc(unauthDb, "students/stu-1")));
    await assertFails(getDoc(doc(unauthDb, "years/2027/classes/cls-a")));
    await assertFails(getDoc(doc(unauthDb, "years/2027/fees/fee-1")));
    await assertFails(setDoc(doc(unauthDb, "contact_messages/msg-2"), { name: "Anon" }));
    await assertFails(setDoc(doc(unauthDb, "students/stu-2"), { name: "Anon" }));
  });

  it("teacher reads only own classes, slots, sessions, salaries, invoices, and notifications", async () => {
    const teacherDb = testEnv.authenticatedContext(TEACHER_A_UID, { role: "teacher" }).firestore();

    // Own resources allowed
    await assertSucceeds(getDoc(doc(teacherDb, "years/2027/classes/cls-a")));
    await assertSucceeds(getDoc(doc(teacherDb, "years/2027/classes/cls-a/enrolments/stu-1")));
    await assertSucceeds(getDoc(doc(teacherDb, "years/2027/slots/slot-a")));
    await assertSucceeds(getDoc(doc(teacherDb, "years/2027/sessions/sess-a")));
    await assertSucceeds(getDoc(doc(teacherDb, "years/2027/salaries/sal-a")));
    await assertSucceeds(getDoc(doc(teacherDb, "years/2027/invoices/inv-a")));
    await assertSucceeds(getDoc(doc(teacherDb, "notifications/notif-a")));

    // Another teacher's resources denied
    await assertFails(getDoc(doc(teacherDb, "years/2027/classes/cls-b")));
    await assertFails(getDoc(doc(teacherDb, "years/2027/classes/cls-b/enrolments/stu-1")));
    await assertFails(getDoc(doc(teacherDb, "years/2027/slots/slot-b")));
    await assertFails(getDoc(doc(teacherDb, "years/2027/sessions/sess-b")));
    await assertFails(getDoc(doc(teacherDb, "years/2027/salaries/sal-b")));
    await assertFails(getDoc(doc(teacherDb, "years/2027/invoices/inv-b")));
    await assertFails(getDoc(doc(teacherDb, "notifications/notif-b")));

    // Fees, students, and settings denied
    await assertFails(getDoc(doc(teacherDb, "years/2027/fees/fee-1")));
    await assertFails(getDoc(doc(teacherDb, "years/2027/classes/cls-a/terms/t1")));
    await assertFails(getDoc(doc(teacherDb, "students/stu-1")));
    await assertFails(getDoc(doc(teacherDb, "years/2027/roster/stu-1")));
    await assertFails(getDoc(doc(teacherDb, "settings/college")));
  });

  it("teacher cannot write directly to sessions, fees, salaries, classes, students, or settings", async () => {
    const teacherDb = testEnv.authenticatedContext(TEACHER_A_UID, { role: "teacher" }).firestore();
    await assertFails(updateDoc(doc(teacherDb, "years/2027/sessions/sess-a"), { status: "held" }));
    await assertFails(setDoc(doc(teacherDb, "years/2027/fees/fee-2"), { amount: 100 }));
    await assertFails(setDoc(doc(teacherDb, "years/2027/salaries/sal-a"), { amount: 99999 }));
    await assertFails(updateDoc(doc(teacherDb, "years/2027/classes/cls-a"), { name: "Hacked" }));
    await assertFails(setDoc(doc(teacherDb, "students/stu-new"), { name: "Hacked" }));
    await assertFails(updateDoc(doc(teacherDb, "settings/college"), { name: "Hacked" }));
  });

  it("owner can read all codebase collections and cannot change a student's joinedAt", async () => {
    const ownerDb = testEnv.authenticatedContext(OWNER_UID, { role: "owner" }).firestore();

    const collectionDocPaths: Record<(typeof ALL_CODEBASE_COLLECTIONS)[number], string> = {
      settings: "settings/college",
      users: `users/${OWNER_UID}`,
      teachers: `teachers/${TEACHER_A_UID}`,
      students: "students/stu-1",
      finished: "finished/stu-grad",
      years: "years/2027",
      roster: "years/2027/roster/stu-1",
      classes: "years/2027/classes/cls-a",
      terms: "years/2027/classes/cls-a/terms/t1",
      enrolments: "years/2027/classes/cls-a/enrolments/stu-1",
      slots: "years/2027/slots/slot-a",
      timetableSlots: "years/2027/timetableSlots/ts-a",
      sessions: "years/2027/sessions/sess-a",
      requests: "years/2027/requests/req-a",
      correctionRequests: "years/2027/correctionRequests/creq-a",
      fees: "years/2027/fees/fee-1",
      salaries: "years/2027/salaries/sal-a",
      invoices: "years/2027/invoices/inv-a",
      auditLog: "years/2027/auditLog/log-1",
      counters: "years/2027/counters/receipts",
      notifications: "notifications/notif-a",
      fcmTokens: "fcmTokens/tok-1",
      contact_messages: "contact_messages/msg-1",
      mail: "mail/mail-1",
    };

    assert.equal(Object.keys(collectionDocPaths).length, ALL_CODEBASE_COLLECTIONS.length);
    for (const p of Object.values(collectionDocPaths)) {
      await assertSucceeds(getDoc(doc(ownerDb, p)));
    }

    // Unlisted collection is denied even to owner (default deny)
    await assertFails(getDoc(doc(ownerDb, "unlisted_collection/doc-1")));

    // Owner can update student name if joinedAt is unchanged, but CANNOT change joinedAt
    await assertSucceeds(updateDoc(doc(ownerDb, "students/stu-1"), { name: "Updated Name" }));
    await assertFails(updateDoc(doc(ownerDb, "students/stu-1"), { joinedAt: "2020-01-01T00:00:00Z" }));
  });
});
