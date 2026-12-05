"use client";

import React, { useState, useMemo } from "react";
import { Card } from "@/components/ui/Card";
import { checkClash } from "@/lib/clash";
import type { TimeInterval } from "@/types";
import { AlertCircle, CheckCircle2, Calendar } from "lucide-react";

const EXISTING_SLOTS: TimeInterval[] = [
  {
    id: "slot-1",
    classId: "cls-g8-sci",
    className: "Grade 8 Science",
    grade: "Grade 8",
    teacherId: "t-perera",
    teacherName: "Mr Perera",
    weekday: 2, // Tuesday
    startTime: "16:00",
    endTime: "17:00",
  },
  {
    id: "slot-2",
    classId: "cls-g10-math",
    className: "Grade 10 Maths",
    grade: "Grade 10",
    teacherId: "t-fernando",
    teacherName: "Ms Fernando",
    weekday: 2,
    startTime: "16:00",
    endTime: "17:00",
  },
  {
    id: "slot-3",
    classId: "cls-g11-eng",
    className: "Grade 11 English",
    grade: "Grade 11",
    teacherId: "t-silva",
    teacherName: "Mr Silva",
    weekday: 2,
    startTime: "16:00",
    endTime: "17:00",
  },
];

const TEACHER_OPTIONS = [
  { id: "t-perera", name: "Mr Perera" },
  { id: "t-fernando", name: "Ms Fernando" },
  { id: "t-jayasinghe", name: "Ms Jayasinghe (Free at 4:00 pm)" },
];

const TIME_OPTIONS = [
  { id: "16:00-17:00", label: "Tue 4:00 – 5:00 pm", start: "16:00", end: "17:00" },
  { id: "16:30-17:30", label: "Tue 4:30 – 5:30 pm", start: "16:30", end: "17:30" },
  { id: "17:00-18:00", label: "Tue 5:00 – 6:00 pm (Touching)", start: "17:00", end: "18:00" },
];

export function ClashSimulator() {
  const [teacherId, setTeacherId] = useState("t-perera");
  const [timeKey, setTimeKey] = useState("16:30-17:30");

  const result = useMemo(() => {
    const teacher = TEACHER_OPTIONS.find((t) => t.id === teacherId) || TEACHER_OPTIONS[0];
    const slot = TIME_OPTIONS.find((t) => t.id === timeKey) || TIME_OPTIONS[0];
    const candidate: TimeInterval = {
      id: "cand-1",
      classId: "cls-g9-hist",
      className: "Grade 9 History",
      grade: "Grade 9",
      teacherId: teacher.id,
      teacherName: teacher.name.replace(" (Free at 4:00 pm)", ""),
      weekday: 2,
      startTime: slot.start,
      endTime: slot.end,
    };
    return checkClash(candidate, EXISTING_SLOTS);
  }, [teacherId, timeKey]);

  return (
    <Card className="p-5 bg-[#FFFFFF]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#1F5C4D]">
            Live Clash Rule Engine
          </div>
          <h3 className="font-serif text-lg font-semibold text-[#1C1F23]">
            Existing Tuesday 4:00 – 5:00 pm Schedule (3 Halls Full)
          </h3>
          <div className="divide-y divide-[#E4E1DA] border border-[#E4E1DA] rounded-[6px] bg-[#FAF9F6]">
            {EXISTING_SLOTS.map((s) => (
              <div key={s.id} className="px-3 py-2 flex items-center justify-between text-xs">
                <div>
                  <div className="font-medium text-[#1C1F23]">{s.className}</div>
                  <div className="text-[#5F6670]">{s.teacherName}</div>
                </div>
                <span className="text-[#1F5C4D] font-medium tabular-nums">4:00 – 5:00 pm</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="sim-teacher"
                className="block text-xs font-medium text-[#1C1F23] mb-1.5"
              >
                Try scheduling Grade 9 History with
              </label>
              <select
                id="sim-teacher"
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                className="w-full min-h-[44px] h-[44px] px-3 py-2 text-xs sm:text-sm bg-[#FFFFFF] text-[#1C1F23] border border-[#E4E1DA] rounded-[6px]"
              >
                {TEACHER_OPTIONS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="sim-time"
                className="block text-xs font-medium text-[#1C1F23] mb-1.5"
              >
                Time slot
              </label>
              <select
                id="sim-time"
                value={timeKey}
                onChange={(e) => setTimeKey(e.target.value)}
                className="w-full min-h-[44px] h-[44px] px-3 py-2 text-xs sm:text-sm bg-[#FFFFFF] text-[#1C1F23] border border-[#E4E1DA] rounded-[6px]"
              >
                {TIME_OPTIONS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {result.hasClash ? (
            <div
              role="status"
              className="p-4 rounded-[6px] border border-[#F5C7C3] bg-[#FFF8F6] flex items-start gap-2.5"
            >
              <AlertCircle
                className="w-4 h-4 text-[#A32A2A] shrink-0 mt-0.5"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <div className="text-xs">
                <div className="font-semibold uppercase tracking-wider text-[#A32A2A]">
                  Refused by Clash Check
                </div>
                <p className="text-[#1C1F23] mt-1">{result.message}</p>
              </div>
            </div>
          ) : (
            <div
              role="status"
              className="p-4 rounded-[6px] border border-[#C2DDD4] bg-[#E6F0EC] flex items-start gap-2.5"
            >
              <CheckCircle2
                className="w-4 h-4 text-[#1F5C4D] shrink-0 mt-0.5"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <div className="text-xs">
                <div className="font-semibold uppercase tracking-wider text-[#1F5C4D]">
                  Slot Allowed
                </div>
                <p className="text-[#1C1F23] mt-1 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#1F5C4D]" strokeWidth={1.5} aria-hidden="true" />
                  No teacher conflict and hall capacity is available (touching end-to-start times are allowed).
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

