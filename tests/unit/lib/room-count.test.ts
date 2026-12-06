import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { checkClash } from "@/lib/clash";
import type { TimeInterval } from "@/types";

const ROOT = process.cwd();

describe("Item 2: Per-College Room Count", () => {
  it("migration adds colleges.room_count (1..20, default 3) and updates check_schedule_clash", () => {
    const sql = fs.readFileSync(
      path.join(ROOT, "supabase/migrations/20261206000003_per_college_room_count.sql"),
      "utf8"
    );
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS room_count integer NOT NULL DEFAULT 3/i);
    expect(sql).toMatch(/CHECK\s*\(\s*room_count\s+BETWEEN\s+1\s+AND\s+20\s*\)/i);
    expect(sql).toMatch(/CREATE OR REPLACE FUNCTION public\.check_schedule_clash/i);
    expect(sql).toMatch(/v_room_count/);
    expect(sql).toMatch(/v_active_count > v_room_count/);
  });

  it("enforces 1, 3, and 5 rooms in checkClash and includes room count in error message", () => {
    const slot = (i: number): TimeInterval => ({
      id: `slot-${i}`,
      teacherId: `t-${i}`,
      classId: `c-${i}`,
      grade: `Grade ${i}`,
      weekday: 1,
      startTime: "09:00",
      endTime: "11:00",
    });

    expect(checkClash(slot(2), [slot(1)], 1).hasClash).toBe(true);
    expect(checkClash(slot(2), [slot(1)], 1).message).toContain("1");

    expect(checkClash(slot(3), [slot(1), slot(2)], 3).hasClash).toBe(false);
    expect(checkClash(slot(4), [slot(1), slot(2), slot(3)], 3).hasClash).toBe(true);
    expect(checkClash(slot(4), [slot(1), slot(2), slot(3)], 3).message).toContain("3");

    expect(checkClash(slot(5), [1, 2, 3, 4].map(slot), 5).hasClash).toBe(false);
    expect(checkClash(slot(6), [1, 2, 3, 4, 5].map(slot), 5).hasClash).toBe(true);
    expect(checkClash(slot(6), [1, 2, 3, 4, 5].map(slot), 5).message).toContain("5");
  });

  it("serialized per-college lock prevents concurrent parallel calls from exceeding room_count", async () => {
    const roomCount = 3;
    const stored: TimeInterval[] = [];
    let lockQueue: Promise<void> = Promise.resolve();

    async function createSlotSerialized(candidate: TimeInterval): Promise<boolean> {
      const prev = lockQueue;
      let release!: () => void;
      lockQueue = new Promise<void>((r) => {
        release = r;
      });
      await prev;
      try {
        const res = checkClash(candidate, stored, roomCount);
        if (res.hasClash) return false;
        stored.push(candidate);
        return true;
      } finally {
        release();
      }
    }

    const candidates: TimeInterval[] = [1, 2, 3, 4, 5, 6].map((i) => ({
      id: `p-${i}`,
      teacherId: `teacher-${i}`,
      classId: `class-${i}`,
      grade: `Grade ${i}`,
      weekday: 3,
      startTime: "15:00",
      endTime: "17:00",
    }));

    const outcomes = await Promise.all(candidates.map(createSlotSerialized));
    expect(outcomes.filter(Boolean)).toHaveLength(3);
    expect(stored).toHaveLength(3);
  });

  it("removes hardcoded Max 3 Rooms from timetable and institution settings", () => {
    const timetable = fs.readFileSync(
      path.join(ROOT, "app/(owner)/owner/timetable/page.tsx"),
      "utf8"
    );
    expect(timetable).not.toContain('label="Max 3 Rooms"');
    expect(timetable).toContain("Max ${roomCount}");

    const instRoute = fs.readFileSync(
      path.join(ROOT, "app/api/owner/settings/institution/route.ts"),
      "utf8"
    );
    expect(instRoute).toContain("room_count");
    expect(instRoute).not.toContain("maxRooms: 3");
  });
});
