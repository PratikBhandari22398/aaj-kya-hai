import { describe, expect, it } from "vitest";
import type { Holiday, LectureChange } from "@/data/changes";
import type { Lecture } from "@/data/lectures";
import {
  activeLectures,
  changeBanner,
  dateForDay,
  dateKey,
  getNextActiveLecture,
  resolveDay,
} from "@/lib/day-schedule";

const physics: Lecture = {
  id: "phy",
  subject: "Physics",
  teacher: "Prof. Mehta",
  room: "B-103",
  day: 2,
  startTime: "10:00",
  endTime: "11:00",
  color: "amber",
};
const maths: Lecture = { ...physics, id: "mat", subject: "Maths", startTime: "11:00", endTime: "12:00" };
const wednesday: Lecture = { ...physics, id: "wed", subject: "Chemistry", day: 3 };
const lectures = [physics, maths, wednesday];
// 15 December 2026 is a Tuesday.
const tuesday = new Date(2026, 11, 15, 9, 0);
const change = (patch: Partial<LectureChange>): LectureChange => ({
  id: "c",
  lectureId: "phy",
  date: "2026-12-15",
  kind: "cancelled",
  newStartTime: null,
  newEndTime: null,
  newRoom: null,
  newTeacher: null,
  ...patch,
});

describe("One-date schedule changes", () => {
  it("cancels a lecture on that date only, leaving the weekly timetable alone", () => {
    const day = resolveDay(lectures, tuesday, [change({})], []);
    expect(activeLectures(day.lectures).map((item) => item.id)).toEqual(["mat"]);
    expect(day.lectures).toHaveLength(2);
    const nextWeek = resolveDay(lectures, new Date(2026, 11, 22), [change({})], []);
    expect(activeLectures(nextWeek.lectures)).toHaveLength(2);
    expect(physics.startTime).toBe("10:00");
  });
  it("moves a rescheduled lecture to its new time and room, and re-sorts the day", () => {
    const day = resolveDay(
      lectures,
      tuesday,
      [change({ kind: "rescheduled", newStartTime: "14:00", newEndTime: "15:00", newRoom: "Lab 2" })],
      [],
    );
    expect(day.lectures.map((item) => item.id)).toEqual(["mat", "phy"]);
    expect(day.lectures[1]).toMatchObject({ startTime: "14:00", endTime: "15:00", room: "Lab 2" });
    expect(day.lectures[1]?.original?.room).toBe("B-103");
  });
  it("shows the substitute teacher for a substituted lecture", () => {
    const day = resolveDay(
      lectures,
      tuesday,
      [change({ kind: "substituted", newTeacher: "Dr. Rao" })],
      [],
    );
    expect(day.lectures[0]).toMatchObject({ teacher: "Dr. Rao", startTime: "10:00" });
  });
  it("words the home banner from what changed", () => {
    expect(changeBanner(resolveDay(lectures, tuesday, [change({})], []))).toBe(
      "1 lecture cancelled today",
    );
    expect(
      changeBanner(
        resolveDay(
          lectures,
          tuesday,
          [change({}), change({ id: "d", lectureId: "mat" })],
          [],
        ),
      ),
    ).toBe("2 lectures cancelled today");
    expect(changeBanner(resolveDay(lectures, tuesday, [], []))).toBeNull();
  });
});

describe("Holidays", () => {
  const diwali: Holiday = { id: "h", name: "Diwali", startDate: "2026-12-15", endDate: "2026-12-16" };
  it("clears every lecture on each date in the range, ends included", () => {
    expect(resolveDay(lectures, tuesday, [], [diwali]).lectures).toEqual([]);
    expect(resolveDay(lectures, new Date(2026, 11, 16), [], [diwali]).holiday?.name).toBe("Diwali");
    expect(resolveDay(lectures, new Date(2026, 11, 17), [], [diwali]).holiday).toBeUndefined();
    expect(changeBanner(resolveDay(lectures, tuesday, [], [diwali]))).toBe(
      "Holiday today: Diwali. No lectures.",
    );
  });
  it("skips holidays and cancelled lectures when finding the next lecture", () => {
    const next = getNextActiveLecture(lectures, tuesday, [], [
      { ...diwali, startDate: "2026-12-16" },
    ]);
    expect(next).toMatchObject({ daysAway: 7, lecture: { id: "phy" } });
    expect(
      getNextActiveLecture(lectures, tuesday, [change({ lectureId: "wed", date: "2026-12-16" })], [])
        ?.daysAway,
    ).toBe(7);
  });
});

describe("Dates", () => {
  it("use the device's local date", () => {
    expect(dateKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(dateKey(dateForDay(tuesday, 2))).toBe("2026-12-15");
    expect(dateKey(dateForDay(tuesday, 1))).toBe("2026-12-21");
  });
});
