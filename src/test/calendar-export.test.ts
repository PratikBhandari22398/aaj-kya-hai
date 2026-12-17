import { describe, expect, it } from "vitest";
import type { Lecture } from "@/data/lectures";
import {
  buildCalendar,
  kolkataDate,
  lecturesInSemester,
  type CalendarOptions,
} from "@/lib/calendar-export";

const physics: Lecture = {
  id: "phy",
  subject: "Applied Physics",
  teacher: "Prof. Mehta",
  room: "B-103",
  day: 4,
  startTime: "10:00",
  endTime: "11:00",
  color: "amber",
};
// 15 December 2026 is a Tuesday.
const options: CalendarOptions = {
  startDate: "2026-12-15",
  semesterEnd: "2027-04-30",
  alarmMinutes: 10,
  createdAt: new Date(Date.UTC(2026, 11, 15, 18, 29, 0)),
};
const lines = (lectures: Lecture[], overrides: Partial<CalendarOptions> = {}) =>
  buildCalendar(lectures, { ...options, ...overrides }).split("\r\n");

describe("Add to Calendar file", () => {
  it("repeats each lecture weekly until the end of the semester end date", () => {
    expect(lines([physics])).toContain("RRULE:FREQ=WEEKLY;BYDAY=TH;UNTIL=20270430T182959Z");
  });
  it("starts on the lecture's next weekday, in the Asia/Kolkata time zone", () => {
    const output = lines([physics, { ...physics, id: "tue", day: 2 }]);
    expect(output).toContain("DTSTART;TZID=Asia/Kolkata:20261217T100000");
    expect(output).toContain("DTEND;TZID=Asia/Kolkata:20261217T110000");
    expect(output).toContain("DTSTART;TZID=Asia/Kolkata:20261215T100000");
    expect(output).toContain("TZID:Asia/Kolkata");
    expect(output).toContain("TZOFFSETTO:+0530");
  });
  it("puts subject and teacher in the title and the room in the location", () => {
    const output = lines([physics]);
    expect(output).toContain("SUMMARY:Applied Physics · Prof. Mehta");
    expect(output).toContain("LOCATION:B-103");
  });
  it("leaves out teacher and room when they are not set", () => {
    const output = lines([{ ...physics, teacher: "", room: "" }]);
    expect(output).toContain("SUMMARY:Applied Physics");
    expect(output.some((line) => line.startsWith("LOCATION"))).toBe(false);
  });
  it("adds an alarm 10 minutes before, or 5 or 15 when chosen", () => {
    expect(lines([physics])).toContain("TRIGGER:-PT10M");
    expect(lines([physics], { alarmMinutes: 5 })).toContain("TRIGGER:-PT5M");
    expect(lines([physics], { alarmMinutes: 15 })).toContain("TRIGGER:-PT15M");
  });
  it("includes every lecture once", () => {
    const output = lines([physics, { ...physics, id: "b", day: 1 }, { ...physics, id: "c" }]);
    expect(output.filter((line) => line === "BEGIN:VEVENT")).toHaveLength(3);
    expect(output.filter((line) => line === "BEGIN:VALARM")).toHaveLength(3);
  });
  it("skips lectures with no class left before the semester ends", () => {
    const short = { ...options, semesterEnd: "2026-12-16" };
    expect(lecturesInSemester([physics, { ...physics, id: "tue", day: 2 }], short)).toHaveLength(1);
  });
  it("escapes punctuation and keeps lines within 75 bytes", () => {
    const output = lines([
      { ...physics, subject: "Maths; Stats, and a very long subject name ".repeat(3).trim() },
    ]);
    expect(output.join("\n")).toContain("Maths\\; Stats\\, and");
    expect(output.every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
  });
  it("reads today's date in Asia/Kolkata, not the device time zone", () => {
    expect(kolkataDate(new Date(Date.UTC(2026, 11, 15, 18, 30, 0)))).toBe("2026-12-16");
    expect(kolkataDate(new Date(Date.UTC(2026, 11, 15, 18, 29, 0)))).toBe("2026-12-15");
  });
});
