// Works out what actually happens on one calendar date: the weekly lectures for that weekday
// with any one-date changes and holidays applied. Pure functions, no storage.
import type { Holiday, LectureChange } from "@/data/changes";
import type { Lecture } from "@/data/lectures";
import { english, type Translate } from "@/lib/i18n";
import { getDayLectures, toMinutes } from "@/lib/schedule";

/** A lecture as it happens on one date: time, room and teacher already adjusted. */
export interface DayLecture extends Lecture {
  /** The date this occurrence falls on, YYYY-MM-DD. */
  date: string;
  change?: LectureChange;
  /** The weekly lecture before the change, for showing what it replaced. */
  original?: Lecture;
}

export interface DaySchedule {
  date: string;
  holiday?: Holiday;
  /** Every lecture of the day in time order, cancelled ones included (empty on a holiday). */
  lectures: DayLecture[];
}

/** YYYY-MM-DD from the Date's local getters, so it follows the device time zone. */
export function dateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, "0")}`;
}
export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}
/** The next date, today included, that falls on `day` (Sunday is 0). */
export function dateForDay(today: Date, day: number): Date {
  return addDays(today, (day - today.getDay() + 7) % 7);
}
/** "Tue, 15 Dec" in the device's language. */
export function formatDateKey(key: string): string {
  const [year = 0, month = 1, day = 1] = key.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}
export function getHoliday(holidays: Holiday[], date: string): Holiday | undefined {
  return holidays.find((holiday) => holiday.startDate <= date && date <= holiday.endDate);
}
export function isCancelled(lecture: DayLecture): boolean {
  return lecture.change?.kind === "cancelled";
}
/** Lectures that still take place: everything except the cancelled ones. */
export function activeLectures(lectures: DayLecture[]): DayLecture[] {
  return lectures.filter((lecture) => !isCancelled(lecture));
}

export function applyChange(
  lecture: Lecture,
  change: LectureChange | undefined,
  date: string,
): DayLecture {
  if (!change) return { ...lecture, date };
  const changed: DayLecture = { ...lecture, date, change, original: lecture };
  if (change.kind === "rescheduled") {
    if (change.newStartTime && change.newEndTime) {
      changed.startTime = change.newStartTime;
      changed.endTime = change.newEndTime;
    }
    if (change.newRoom) changed.room = change.newRoom;
  }
  if (change.kind === "substituted" && change.newTeacher) changed.teacher = change.newTeacher;
  return changed;
}

export function resolveDay(
  lectures: Lecture[],
  date: Date,
  changes: LectureChange[],
  holidays: Holiday[],
): DaySchedule {
  const key = dateKey(date);
  const holiday = getHoliday(holidays, key);
  if (holiday) return { date: key, holiday, lectures: [] };
  const resolved = getDayLectures(lectures, date.getDay())
    .map((lecture) =>
      applyChange(
        lecture,
        changes.find((change) => change.lectureId === lecture.id && change.date === key),
        key,
      ),
    )
    .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));
  return { date: key, lectures: resolved };
}

/** The first lecture that actually takes place on a later day, up to a week ahead. */
export function getNextActiveLecture(
  lectures: Lecture[],
  today: Date,
  changes: LectureChange[],
  holidays: Holiday[],
): { lecture: DayLecture; daysAway: number } | undefined {
  for (let daysAway = 1; daysAway <= 7; daysAway += 1) {
    const day = resolveDay(lectures, addDays(today, daysAway), changes, holidays);
    const lecture = activeLectures(day.lectures)[0];
    if (lecture) return { lecture, daysAway };
  }
  return undefined;
}

/**
 * The home banner, such as "1 lecture cancelled today"; null when nothing changed.
 * `when` is "today", "tomorrow" or an already translated phrase such as "on Friday".
 */
export function changeBanner(
  day: DaySchedule,
  when = "today",
  t: Translate = english,
): string | null {
  const whenText = t(when);
  if (day.holiday) {
    return day.holiday.name
      ? t("Holiday {when}: {name}. No lectures.", { when: whenText, name: day.holiday.name })
      : t("Holiday {when}. No lectures.", { when: whenText });
  }
  const amount = (kind: string) =>
    day.lectures.filter((lecture) => lecture.change?.kind === kind).length;
  const part = (kind: string, one: string, many: string) => {
    const n = amount(kind);
    return n === 0 ? null : t(n === 1 ? one : many, { n });
  };
  const parts = [
    part("cancelled", "{n} lecture cancelled", "{n} lectures cancelled"),
    part("rescheduled", "{n} lecture rescheduled", "{n} lectures rescheduled"),
    part("substituted", "{n} lecture with a substitute", "{n} lectures with a substitute"),
  ].filter((item) => item !== null);
  return parts.length > 0
    ? t("{changes} {when}", { changes: parts.join(", "), when: whenText })
    : null;
}
