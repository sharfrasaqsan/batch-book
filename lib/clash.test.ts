import { test, describe } from "node:test";
import assert from "node:assert";
import { doIntervalsOverlap, checkClash } from "./clash.ts";
import type { TimeInterval } from "../types/index.ts";

describe("Clash Rules", () => {
  test("touching times are allowed (do NOT overlap)", () => {
    assert.strictEqual(
      doIntervalsOverlap("08:30", "10:30", "10:30", "12:00"),
      false
    );
    assert.strictEqual(
      doIntervalsOverlap("10:30", "12:00", "08:30", "10:30"),
      false
    );
  });

  test("overlapping times correctly detected (partial overlap)", () => {
    assert.strictEqual(
      doIntervalsOverlap("08:30", "10:30", "09:00", "11:00"),
      true
    );
    assert.strictEqual(
      doIntervalsOverlap("09:00", "11:00", "08:30", "10:30"),
      true
    );
    assert.strictEqual(
      doIntervalsOverlap("08:30", "11:30", "09:00", "10:00"),
      true
    );
  });

  test("Rule 1: Teacher cannot have two overlapping sessions (plain sentence)", () => {
    const existing: TimeInterval[] = [
      {
        id: "slot-1",
        teacherId: "teacher-1",
        teacherName: "Mr Perera",
        classId: "class-1",
        className: "Grade 8 Science",
        grade: "Grade 8",
        weekday: 2, // Tuesday
        startTime: "16:00",
        endTime: "17:00",
      },
    ];

    const candidate: TimeInterval = {
      id: "candidate-1",
      teacherId: "teacher-1",
      teacherName: "Mr Perera",
      classId: "class-2",
      className: "Grade 9 Maths",
      grade: "Grade 9",
      weekday: 2,
      startTime: "16:30",
      endTime: "17:30",
    };

    const result = checkClash(candidate, existing);
    assert.strictEqual(result.hasClash, true);
    assert.strictEqual(
      result.message,
      "Mr Perera already teaches Grade 8 Science on Tuesday from 04:00 PM to 05:00 PM."
    );
  });

  test("Rule 2: At most 3 classes may overlap at any moment (4th class blocked)", () => {
    const existing: TimeInterval[] = [
      {
        id: "c1",
        teacherId: "t1",
        classId: "cls1",
        grade: "Grade 9",
        weekday: 1,
        startTime: "09:00",
        endTime: "11:00",
      },
      {
        id: "c2",
        teacherId: "t2",
        classId: "cls2",
        grade: "Grade 10",
        weekday: 1,
        startTime: "09:00",
        endTime: "11:00",
      },
      {
        id: "c3",
        teacherId: "t3",
        classId: "cls3",
        grade: "Grade 11",
        weekday: 1,
        startTime: "09:00",
        endTime: "11:00",
      },
    ];

    const candidate: TimeInterval = {
      id: "c4",
      teacherId: "t4",
      classId: "cls4",
      grade: "Grade 12",
      weekday: 1,
      startTime: "09:30",
      endTime: "10:30",
    };

    const result = checkClash(candidate, existing);
    assert.strictEqual(result.hasClash, true);
    assert.strictEqual(result.message, "3 classes already run at that time. We currently have 3 classrooms.");
  });

  test("Rule 4: Classes of the same grade MAY overlap with different teachers, flagging hasGradeWarning", () => {
    const existing: TimeInterval[] = [
      {
        id: "c1",
        teacherId: "t1",
        teacherName: "Mr. Fernando",
        classId: "cls1",
        className: "Grade 10 Science",
        grade: "Grade 10",
        weekday: 1,
        startTime: "09:00",
        endTime: "11:00",
      },
    ];

    const candidate: TimeInterval = {
      id: "c2",
      teacherId: "t2",
      teacherName: "Mrs. Perera",
      classId: "cls2",
      className: "Grade 10 Maths",
      grade: "Grade 10",
      weekday: 1,
      startTime: "09:00",
      endTime: "11:00",
    };

    const result = checkClash(candidate, existing);
    assert.strictEqual(result.hasClash, false);
    assert.strictEqual(result.hasGradeWarning, true);
    assert.strictEqual(result.gradeConflictClass, "Grade 10 Science");
    assert.strictEqual(
      result.warningMessage,
      "Grade 10 Maths overlaps with Grade 10 Science on Monday (09:00 AM - 11:00 AM)."
    );
  });

  test("Different grades overlapping with different teachers do NOT flag a grade warning", () => {
    const existing: TimeInterval[] = [
      {
        id: "c1",
        teacherId: "t1",
        teacherName: "Mr. Fernando",
        classId: "cls1",
        className: "Grade 10 Science",
        grade: "Grade 10",
        weekday: 1,
        startTime: "09:00",
        endTime: "11:00",
      },
    ];

    const candidate: TimeInterval = {
      id: "c2",
      teacherId: "t2",
      teacherName: "Mrs. Perera",
      classId: "cls2",
      className: "Grade 11 Maths",
      grade: "Grade 11",
      weekday: 1,
      startTime: "09:00",
      endTime: "11:00",
    };

    const result = checkClash(candidate, existing);
    assert.strictEqual(result.hasClash, false);
    assert.strictEqual(result.hasGradeWarning, false);
  });

  test("Same class overlapping with another session of itself produces a hard clash", () => {
    const existing: TimeInterval[] = [
      {
        id: "c1",
        teacherId: "t1",
        teacherName: "Mr. Fernando",
        classId: "cls1",
        className: "Grade 10 Science",
        grade: "Grade 10",
        weekday: 1,
        startTime: "09:00",
        endTime: "11:00",
      },
    ];

    const candidate: TimeInterval = {
      id: "c2",
      teacherId: "t2",
      teacherName: "Substitute Teacher",
      classId: "cls1",
      className: "Grade 10 Science",
      grade: "Grade 10",
      weekday: 1,
      startTime: "10:00",
      endTime: "12:00",
    };

    const result = checkClash(candidate, existing);
    assert.strictEqual(result.hasClash, true);
    assert.ok(result.message?.includes("already has a session on Monday from 09:00 AM to 11:00 AM"));
  });

  test("End time must be strictly after start time", () => {
    const candidate: TimeInterval = {
      id: "c-invalid",
      teacherId: "t1",
      classId: "cls1",
      grade: "Grade 10",
      weekday: 1,
      startTime: "11:00",
      endTime: "10:00",
    };
    const result = checkClash(candidate, []);
    assert.strictEqual(result.hasClash, true);
    assert.strictEqual(result.message, "End time must be after start time.");
  });

  test("Per-college room count: 1, 3, and 5 rooms block the right concurrent class with count in error", () => {
    const makeSlot = (n: number): TimeInterval => ({
      id: `s${n}`,
      teacherId: `t${n}`,
      teacherName: `Teacher ${n}`,
      classId: `cls${n}`,
      className: `Grade ${5 + n} Subject`,
      grade: `Grade ${5 + n}`,
      weekday: 2,
      startTime: "14:00",
      endTime: "16:00",
    });

    // 1 room: 2nd concurrent class is blocked with "1 classroom"
    const res1 = checkClash(makeSlot(2), [makeSlot(1)], 1);
    assert.strictEqual(res1.hasClash, true);
    assert.ok(res1.message?.includes("1 classroom"));

    // 3 rooms: 3rd allowed, 4th blocked with "3 classrooms"
    const res3Ok = checkClash(makeSlot(3), [makeSlot(1), makeSlot(2)], 3);
    assert.strictEqual(res3Ok.hasClash, false);
    const res3Block = checkClash(makeSlot(4), [makeSlot(1), makeSlot(2), makeSlot(3)], 3);
    assert.strictEqual(res3Block.hasClash, true);
    assert.ok(res3Block.message?.includes("3 classrooms"));

    // 5 rooms: 5th allowed, 6th blocked with "5 classrooms"
    const fourExisting = [1, 2, 3, 4].map(makeSlot);
    const res5Ok = checkClash(makeSlot(5), fourExisting, 5);
    assert.strictEqual(res5Ok.hasClash, false);
    const fiveExisting = [1, 2, 3, 4, 5].map(makeSlot);
    const res5Block = checkClash(makeSlot(6), fiveExisting, 5);
    assert.strictEqual(res5Block.hasClash, true);
    assert.ok(res5Block.message?.includes("5 classrooms"));
  });
});
