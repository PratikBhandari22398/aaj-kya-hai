// Builds an iCalendar (.ics) file from the timetable. Pure text in, text out: no browser APIs,
// so it can be tested and reused by a server later.
import type { Lecture } from "@/data/lectures";

export const CALENDAR_TIME_ZONE = "Asia/Kolkata";
export const alarmChoices = [5, 10, 15] as const;
export type AlarmMinutes = (typeof alarmChoices)[number];

export interface CalendarOptions {
  /** First day events may start on, as YYYY-MM-DD in Asia/Kolkata. */
  startDate: string;
  /** Last day of the semester (inclusive), as YYYY-MM-DD. */
  semesterEnd: string;
  alarmMinutes: AlarmMinutes;
  /** When the file was made; only used for DTSTAMP. */
  createdAt: Date;
}

const DAY_CODES = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const DAY_MS = 86_400_000;

/** Today's date in Asia/Kolkata as YYYY-MM-DD, whatever the device time zone is. */
export function kolkataDate(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CALENDAR_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function toUtcDay(date: string): number {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

/** The first date on or after `startDate` that falls on `day` (Sunday is 0), as YYYYMMDD. */
function firstOccurrence(startDate: string, day: number): string {
  const start = toUtcDay(startDate);
  const offset = (day - new Date(start).getUTCDay() + 7) % 7;
  return new Date(start + offset * DAY_MS).toISOString().slice(0, 10).replaceAll("-", "");
}

function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Calendar apps require lines of at most 75 bytes; longer ones continue after a space. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function utcStamp(date: Date): string {
  return `${date.toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`;
}

/** Lectures that still have at least one class between the start date and the semester end. */
export function lecturesInSemester(lectures: Lecture[], options: CalendarOptions): Lecture[] {
  const end = options.semesterEnd.replaceAll("-", "");
  return lectures.filter((lecture) => firstOccurrence(options.startDate, lecture.day) <= end);
}

export function buildCalendar(lectures: Lecture[], options: CalendarOptions): string {
  // India has no daylight saving, so the end of the last day (23:59:59 IST) is 18:29:59 UTC.
  const until = `${options.semesterEnd.replaceAll("-", "")}T182959Z`;
  const stamp = utcStamp(options.createdAt);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Aaj Kya Hai//Lecture Timetable//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Aaj Kya Hai? Lectures",
    `X-WR-TIMEZONE:${CALENDAR_TIME_ZONE}`,
    "BEGIN:VTIMEZONE",
    `TZID:${CALENDAR_TIME_ZONE}`,
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0530",
    "TZOFFSETTO:+0530",
    "TZNAME:IST",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
  for (const lecture of lecturesInSemester(lectures, options)) {
    const date = firstOccurrence(options.startDate, lecture.day);
    const time = (value: string) => `${date}T${value.replace(":", "")}00`;
    const title = lecture.teacher ? `${lecture.subject} · ${lecture.teacher}` : lecture.subject;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${lecture.id}@aaj-kya-hai`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=${CALENDAR_TIME_ZONE}:${time(lecture.startTime)}`,
      `DTEND;TZID=${CALENDAR_TIME_ZONE}:${time(lecture.endTime)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${DAY_CODES[lecture.day]};UNTIL=${until}`,
      `SUMMARY:${escapeText(title)}`,
    );
    if (lecture.room) lines.push(`LOCATION:${escapeText(lecture.room)}`);
    if (lecture.teacher) lines.push(`DESCRIPTION:${escapeText(`Teacher: ${lecture.teacher}`)}`);
    lines.push(
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeText(`${lecture.subject} starts in ${options.alarmMinutes} minutes`)}`,
      `TRIGGER:-PT${options.alarmMinutes}M`,
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(fold).join("\r\n")}\r\n`;
}
