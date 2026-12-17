import type { Lecture } from "@/data/lectures";
import { english, type Translate } from "@/lib/i18n";

export type LectureStatus = "done" | "ongoing" | "upcoming";

/** A moment within the week: day (Sunday is 0) and minutes since local midnight. */
export interface Clock {
  day: number;
  minutes: number;
}

/** Gaps shorter than this are a walk between rooms, not free time. */
export const MIN_FREE_MINUTES = 15;

export interface FreeSlot {
  start: number;
  end: number;
  /** The lecture this free slot comes right before. */
  beforeId: string;
}

/** Reads the device's local time zone through the Date's local getters. */
export function clockFromDate(date: Date): Clock {
  return { day: date.getDay(), minutes: date.getHours() * 60 + date.getMinutes() };
}
export function toMinutes(time: string): number {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return hours * 60 + minutes;
}
export function getStatus(lecture: Lecture, now: number): LectureStatus {
  if (now >= toMinutes(lecture.endTime)) return "done";
  if (now >= toMinutes(lecture.startTime)) return "ongoing";
  return "upcoming";
}
export function getDayLectures<T extends Lecture>(items: T[], day: number): T[] {
  return items
    .filter((lecture) => lecture.day === day)
    .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));
}
export function getNextLecture<T extends Lecture>(items: T[], now: number): T | undefined {
  return [...items]
    .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime))
    .find((lecture) => toMinutes(lecture.startTime) > now);
}
export function getOngoingLecture<T extends Lecture>(items: T[], now: number): T | undefined {
  return [...items]
    .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime))
    .find((lecture) => getStatus(lecture, now) === "ongoing");
}
export function startsIn(lecture: Lecture, now: number): number {
  return Math.max(0, toMinutes(lecture.startTime) - now);
}
export function minutesLeft(lecture: Lecture, now: number): number {
  return Math.max(0, toMinutes(lecture.endTime) - now);
}
/** "24 min", "1 h", "1 h 20 min". */
export function formatDuration(minutes: number, t: Translate = english): string {
  if (minutes < 60) return t("{n} min", { n: minutes });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? t("{h} h", { h: hours }) : t("{h} h {n} min", { h: hours, n: rest });
}
export function formatTime(time: string): string {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")}`;
}
export function timeRange(lecture: Pick<Lecture, "startTime" | "endTime">): string {
  const suffix = toMinutes(lecture.endTime) >= 720 ? "PM" : "AM";
  const startSuffix = toMinutes(lecture.startTime) >= 720 ? "PM" : "AM";
  return `${formatTime(lecture.startTime)}${startSuffix !== suffix ? ` ${startSuffix}` : ""} – ${formatTime(lecture.endTime)} ${suffix}`;
}
function minutesToTime(minutes: number): string {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}
/** Free time between one day's lectures, measured from the latest end so far. */
export function getFreeSlots(dayLectures: Lecture[]): FreeSlot[] {
  const sorted = getDayLectures(dayLectures, dayLectures[0]?.day ?? 0);
  const slots: FreeSlot[] = [];
  let latestEnd: number | undefined;
  for (const lecture of sorted) {
    const start = toMinutes(lecture.startTime);
    if (latestEnd !== undefined && start - latestEnd >= MIN_FREE_MINUTES) {
      slots.push({ start: latestEnd, end: start, beforeId: lecture.id });
    }
    latestEnd = Math.max(latestEnd ?? 0, toMinutes(lecture.endTime));
  }
  return slots;
}
export function freeLabel(slot: Pick<FreeSlot, "start" | "end">, t: Translate = english): string {
  return t("Free {start} - {end} 🎉", {
    start: formatTime(minutesToTime(slot.start)),
    end: formatTime(minutesToTime(slot.end)),
  });
}
/** The first lecture of the next day that has any, looking up to a week ahead. */
export function getNextDayFirstLecture(
  items: Lecture[],
  today: number,
): { lecture: Lecture; daysAway: number } | undefined {
  for (let daysAway = 1; daysAway <= 7; daysAway += 1) {
    const lecture = getDayLectures(items, (today + daysAway) % 7)[0];
    if (lecture) return { lecture, daysAway };
  }
  return undefined;
}
/** A lecture must end after it starts. */
export function isValidTimeRange(startTime: string, endTime: string): boolean {
  return toMinutes(endTime) > toMinutes(startTime);
}
/** Lectures on the same day whose time overlaps the candidate; back-to-back lectures do not. */
export function findOverlaps(
  items: Lecture[],
  candidate: Pick<Lecture, "day" | "startTime" | "endTime">,
  ignoreId?: string,
): Lecture[] {
  const start = toMinutes(candidate.startTime);
  const end = toMinutes(candidate.endTime);
  return getDayLectures(items, candidate.day).filter(
    (lecture) =>
      lecture.id !== ignoreId &&
      start < toMinutes(lecture.endTime) &&
      end > toMinutes(lecture.startTime),
  );
}
