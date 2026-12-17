import { describe, expect, it } from "vitest";
import type { Lecture } from "@/data/lectures";
import {
  clockFromDate,
  findOverlaps,
  formatDuration,
  freeLabel,
  getDayLectures,
  getFreeSlots,
  getNextDayFirstLecture,
  getNextLecture,
  getOngoingLecture,
  getStatus,
  isValidTimeRange,
  minutesLeft,
  startsIn,
  timeRange,
} from "@/lib/schedule";

const sample: Lecture = {
  id: "test",
  subject: "Test",
  teacher: "Teacher",
  room: "101",
  day: 2,
  startTime: "10:00",
  endTime: "11:00",
  color: "blue",
};
const later: Lecture = { ...sample, id: "later", startTime: "11:15", endTime: "12:15" };
const afternoon: Lecture = { ...sample, id: "afternoon", startTime: "13:00", endTime: "14:00" };
const tuesday = [afternoon, sample, later];

describe("Lecture schedule", () => {
  it("marks finished lectures done, including at the end time", () => {
    expect(getStatus(sample, 660)).toBe("done");
  });
  it("marks a lecture ongoing from its start until its end", () => {
    expect(getStatus(sample, 600)).toBe("ongoing");
    expect(getStatus(sample, 659)).toBe("ongoing");
  });
  it("marks lectures before their start upcoming", () => {
    expect(getStatus(sample, 599)).toBe("upcoming");
  });
  it("chooses the next future lecture, not the ongoing one", () => {
    expect(getNextLecture(tuesday, 10 * 60 + 45)?.id).toBe("later");
  });
  it("computes starts in X min from the start time", () => {
    expect(startsIn(later, 10 * 60 + 51)).toBe(24);
    expect(formatDuration(24)).toBe("24 min");
    expect(formatDuration(80)).toBe("1 h 20 min");
  });
  it("finds the ongoing lecture and its time remaining", () => {
    expect(getOngoingLecture(tuesday, 10 * 60 + 45)?.id).toBe("test");
    expect(minutesLeft(sample, 10 * 60 + 45)).toBe(15);
    expect(getOngoingLecture(tuesday, 11 * 60 + 5)).toBeUndefined();
  });
  it("filters by day and sorts the timeline chronologically", () => {
    expect(
      getDayLectures(
        [{ ...sample, id: "noon", startTime: "12:00" }, { ...sample, day: 3 }, sample],
        2,
      ).map((item) => item.id),
    ).toEqual(["test", "noon"]);
  });
  it("has no next lecture after the last class", () => {
    expect(getNextLecture(tuesday, 16 * 60)).toBeUndefined();
  });
  it("formats a lecture crossing noon clearly", () => {
    expect(timeRange(later)).toBe("11:15 AM – 12:15 PM");
  });
  it("reads the day and time in the device's local time zone", () => {
    expect(clockFromDate(new Date(2026, 11, 15, 22, 45, 59))).toEqual({
      day: 2,
      minutes: 22 * 60 + 45,
    });
  });
});

describe("Free time between lectures", () => {
  it("detects gaps between lectures and labels them", () => {
    const slots = getFreeSlots([
      { ...sample, id: "a", startTime: "10:30", endTime: "11:30" },
      { ...sample, id: "b", startTime: "12:30", endTime: "13:30" },
    ]);
    expect(slots).toEqual([{ start: 690, end: 750, beforeId: "b" }]);
    expect(freeLabel(slots[0] ?? { start: 0, end: 0 })).toBe("Free 11:30 - 12:30 🎉");
  });
  it("ignores back-to-back lectures and gaps too short to count as free", () => {
    expect(
      getFreeSlots([
        sample,
        { ...sample, id: "b", startTime: "11:00", endTime: "12:00" },
        { ...sample, id: "c", startTime: "12:10", endTime: "13:00" },
      ]),
    ).toEqual([]);
  });
  it("measures a gap from the latest end when lectures overlap", () => {
    expect(
      getFreeSlots([
        { ...sample, id: "long", startTime: "09:00", endTime: "12:00" },
        { ...sample, id: "inside", startTime: "10:00", endTime: "11:00" },
        { ...sample, id: "after", startTime: "12:30", endTime: "13:30" },
      ]),
    ).toEqual([{ start: 720, end: 750, beforeId: "after" }]);
  });
});

describe("Next day's first lecture", () => {
  it("picks the earliest lecture of the next day that has one", () => {
    const friday: Lecture = { ...sample, id: "fri", day: 5, startTime: "09:00" };
    const fridayLate: Lecture = { ...sample, id: "fri-late", day: 5, startTime: "14:00" };
    expect(getNextDayFirstLecture([...tuesday, fridayLate, friday], 2)).toEqual({
      lecture: friday,
      daysAway: 3,
    });
  });
  it("wraps around the week, back to the same day next week", () => {
    const monday: Lecture = { ...sample, id: "mon", day: 1 };
    expect(getNextDayFirstLecture([monday], 6)?.daysAway).toBe(2);
    expect(getNextDayFirstLecture([sample], 2)?.daysAway).toBe(7);
    expect(getNextDayFirstLecture([], 2)).toBeUndefined();
  });
});

describe("Lecture validation", () => {
  it("requires the end time to be after the start time", () => {
    expect(isValidTimeRange("10:00", "11:00")).toBe(true);
    expect(isValidTimeRange("10:00", "10:00")).toBe(false);
    expect(isValidTimeRange("11:00", "10:00")).toBe(false);
  });
  it("flags lectures that overlap on the same day", () => {
    const candidate = { day: 2, startTime: "10:30", endTime: "11:30" } as const;
    expect(findOverlaps(tuesday, candidate).map((item) => item.id)).toEqual(["test", "later"]);
  });
  it("does not flag back-to-back lectures, other days, or the lecture being edited", () => {
    expect(findOverlaps(tuesday, { day: 2, startTime: "11:00", endTime: "11:15" })).toEqual([]);
    expect(findOverlaps(tuesday, { day: 3, startTime: "10:00", endTime: "11:00" })).toEqual([]);
    expect(findOverlaps(tuesday, sample, sample.id)).toEqual([]);
  });
});
