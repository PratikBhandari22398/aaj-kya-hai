// Best-effort heuristics and 2D bounding-box grid reconstruction that turn OCR words or
// raw timetable text into lecture drafts.
import type { LectureDay } from "@/data/lectures";

export interface LectureDraft {
  subject: string;
  teacher: string;
  room: string;
  day: LectureDay;
  /** 24-hour HH:mm, or "" when it could not be read. */
  startTime: string;
  endTime: string;
}

export interface OcrBbox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface OcrWord {
  text: string;
  bbox: OcrBbox;
}

const DAY_PATTERN =
  /\b(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?)\b\.?:?/i;
const DAY_PATTERN_GLOBAL =
  /\b(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?)\b\.?:?/gi;
const DAY_PREFIXES = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const MERIDIEM = "(a\\.?m\\.?|p\\.?m\\.?)";
const TIME_RANGE = new RegExp(
  `(\\d{1,2})(?:[:.](\\d{2}))?\\s*${MERIDIEM}?\\s*(?:-|–|—|to|till)\\s*(\\d{1,2})(?:[:.](\\d{2}))?\\s*${MERIDIEM}?`,
  "gi",
);
const TEACHER_PATTERN =
  /\b(?:dr|prof|professor|mr|mrs|ms|miss|er)\.?\s+[A-Za-z][A-Za-z.']*(?:\s+[A-Za-z][A-Za-z.']*){0,2}/i;
const ROOM_PATTERN =
  /\b(?:(?:room|rm|lab|hall|lt|lh|cr|class)\.?\s*(?:no\.?)?\s*[-#:]?\s*[A-Za-z]{0,3}-?\d+[A-Za-z]?|[A-Z]{1,3}-\d{2,4})\b/i;
const NOT_A_LECTURE =
  /^(break|lunch|recess|free|tea|snacks?|holiday|off|tba|n\/?a|-+|—+|_+|\.+|x+)$/i;
const HEADER_WORDS = /\b(days?|times?|periods?|slots?|hours?|timing)\b/gi;
const CELL_SPLIT = /\s*\|\s*|\t+|\s{2,}/;

interface TimeSlot {
  startTime: string;
  endTime: string;
}

function pad(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function toMinutes(hour: number, minute: number, meridiem: "am" | "pm" | undefined): number {
  if (meridiem === "pm" && hour < 12) return (hour + 12) * 60 + minute;
  if (meridiem === "am" && hour === 12) return minute;
  // Without am/pm, college hours 1 to 7 are almost always afternoon.
  if (meridiem === undefined && hour >= 1 && hour <= 7) return (hour + 12) * 60 + minute;
  return hour * 60 + minute;
}

function meridiemOf(value: string | undefined): "am" | "pm" | undefined {
  if (!value) return undefined;
  return value.toLowerCase().startsWith("p") ? "pm" : "am";
}

function parseSlotMatch(
  h1: string,
  m1: string | undefined,
  a1: string | undefined,
  h2: string,
  m2: string | undefined,
  a2: string | undefined,
  allowBareHours: boolean,
): TimeSlot | null {
  if (!allowBareHours && !m1 && !m2 && !a1 && !a2) return null;
  const startHour = Number(h1);
  const endHour = Number(h2);
  const startMinute = Number(m1 ?? 0);
  const endMinute = Number(m2 ?? 0);
  if (startHour > 23 || endHour > 23 || startMinute > 59 || endMinute > 59) return null;
  const endMeridiem = meridiemOf(a2);
  let start = toMinutes(startHour, startMinute, meridiemOf(a1) ?? endMeridiem);
  let end = toMinutes(endHour, endMinute, endMeridiem);
  if (!a1 && endMeridiem && start >= end) start = toMinutes(startHour, startMinute, "am");
  if (end <= start && end + 720 < 1440) end += 720;
  if (end <= start || end >= 1440) return null;
  // Bare hours in timetable headers are typically 1–3 hour classes, not 10-hour spans.
  if (allowBareHours && !m1 && !m2 && !a1 && !a2 && end - start > 240) return null;
  return { startTime: pad(start), endTime: pad(end) };
}

function findTimeSlots(
  line: string,
  allowBareHours = false,
): { slots: TimeSlot[]; rest: string } {
  const slots: TimeSlot[] = [];
  const rest = line.replace(TIME_RANGE, (match, h1, m1, a1, h2, m2, a2) => {
    const slot = parseSlotMatch(h1, m1, a1, h2, m2, a2, allowBareHours);
    if (!slot) return match;
    slots.push(slot);
    return " | ";
  });
  return { slots, rest };
}

function dayIndexOf(token: string): LectureDay | null {
  const match = DAY_PATTERN.exec(token);
  const prefix = match?.[1]?.toLowerCase().slice(0, 3);
  if (!prefix) return null;
  const index = DAY_PREFIXES.indexOf(prefix);
  return index >= 0 ? (index as LectureDay) : null;
}

function clean(value: string): string {
  return value
    .replace(/[()[\]{}]/g, " ")
    .replace(/^[\s\-–—:;,.|/_~]+|[\s\-–—:;,|/_~]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseDetails(text: string): Pick<LectureDraft, "subject" | "teacher" | "room"> {
  let rest = text;
  const room = ROOM_PATTERN.exec(rest)?.[0] ?? "";
  if (room) rest = rest.replace(room, " | ");
  const teacher = TEACHER_PATTERN.exec(rest)?.[0] ?? "";
  if (teacher) rest = rest.replace(teacher, " | ");
  const parts = rest
    .split(/\s*[|;,]\s*|\t+|\s{2,}|\s+[-–—]\s+/)
    .map(clean)
    .filter((part) => /[A-Za-z]/.test(part) && !NOT_A_LECTURE.test(part));
  const subject = parts[0] ?? "";
  const extraTeacher = !teacher && parts[1] && parts[1].length <= 40 ? parts[1] : "";
  return {
    subject,
    teacher: clean(teacher || extraTeacher),
    room: clean(room),
  };
}

function looksLikeTimeHeaderLine(line: string): TimeSlot[] | null {
  const strict = findTimeSlots(line, false);
  if (strict.slots.length >= 2 && !/[A-Za-z]{4,}/.test(strict.rest.replace(HEADER_WORDS, ""))) {
    return strict.slots;
  }
  const bare = findTimeSlots(line, true);
  if (bare.slots.length >= 2 && !/[A-Za-z]{4,}/.test(bare.rest.replace(HEADER_WORDS, ""))) {
    return bare.slots;
  }
  return null;
}

function parseDayHeaderLine(line: string): LectureDay[] | null {
  const cells = line.split(CELL_SPLIT).map((c) => c.trim()).filter(Boolean);
  const days: LectureDay[] = [];
  if (cells.length >= 3) {
    for (const cell of cells) {
      const d = dayIndexOf(cell);
      if (d !== null) days.push(d);
    }
    if (days.length >= 3) return days;
  }
  const matches = [...line.matchAll(DAY_PATTERN_GLOBAL)];
  if (matches.length >= 3) {
    return matches
      .map((m) => dayIndexOf(m[0]))
      .filter((d): d is LectureDay => d !== null);
  }
  return null;
}

/**
 * Reads lectures from timetable text. Understands list lines such as
 * "Mon 9:00-10:00 Physics Prof. Mehta B-103", a day heading followed by timed lines,
 * horizontal grids (times in header row, days in left column), and transposed grids
 * (days in header row, time slots in left column).
 */
export function parseTimetableText(text: string, fallbackDay: LectureDay = 1): LectureDraft[] {
  const drafts: LectureDraft[] = [];
  let currentDay = fallbackDay;
  let timeColumns: TimeSlot[] = [];
  let dayColumns: LectureDay[] = [];

  for (const rawLine of text.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line) continue;

    // 1. Check for Day-column header (Mon | Tue | Wed | Thu | Fri)
    const detectedDayCols = parseDayHeaderLine(line);
    if (detectedDayCols) {
      dayColumns = detectedDayCols;
      timeColumns = [];
      continue;
    }

    // 2. Check for Time-column header (9:00-10:00 | 10:00-11:00 | ...)
    const headerSlots = looksLikeTimeHeaderLine(line);
    if (headerSlots) {
      timeColumns = headerSlots;
      dayColumns = [];
      continue;
    }

    // 3. Transposed grid row: starts with a single time slot followed by day cells
    if (dayColumns.length >= 3) {
      const { slots, rest } = findTimeSlots(line, true);
      if (slots.length === 1 && slots[0]) {
        const slot = slots[0];
        const cells = rest.split(CELL_SPLIT).map((cell) => cell.trim());
        while (cells[0] === "") cells.shift();
        cells.forEach((cell, index) => {
          const day = dayColumns[index];
          const details = parseDetails(cell);
          if (day !== undefined && details.subject && !NOT_A_LECTURE.test(details.subject)) {
            drafts.push({ ...details, day, ...slot });
          }
        });
        continue;
      }
    }

    // 4. Day prefix / heading
    const dayMatch = DAY_PATTERN.exec(line);
    const matchedDay = dayMatch ? dayIndexOf(dayMatch[0]) : null;
    if (dayMatch && matchedDay !== null) {
      currentDay = matchedDay;
      line = line.replace(dayMatch[0], "  ");
    }

    // 5. Inline timed lecture ("Mon 9:00-10:00 Physics Prof. Mehta B-103")
    const { slots, rest } = findTimeSlots(line, false);
    const first = slots[0];
    if (first) {
      const details = parseDetails(rest);
      if (details.subject && !NOT_A_LECTURE.test(details.subject)) {
        drafts.push({ ...details, day: currentDay, ...first });
      }
      continue;
    }

    // 6. Horizontal grid row ("Mon | Maths | Physics | Lunch")
    if (matchedDay !== null && timeColumns.length > 0) {
      const cells = line.split(CELL_SPLIT).map((cell) => cell.trim());
      while (cells[0] === "") cells.shift();
      cells.forEach((cell, index) => {
        const slot = timeColumns[index];
        const details = parseDetails(cell);
        if (slot && details.subject && !NOT_A_LECTURE.test(details.subject)) {
          drafts.push({ ...details, day: currentDay, ...slot });
        }
      });
    }
  }
  return drafts;
}

interface VisualLine {
  words: OcrWord[];
  y0: number;
  y1: number;
  yCenter: number;
  text: string;
}

function clusterLines(words: OcrWord[]): VisualLine[] {
  const cleanWords = words.filter((w) => w.text.trim().length > 0);
  if (cleanWords.length === 0) return [];
  const heights = cleanWords
    .map((w) => Math.max(4, w.bbox.y1 - w.bbox.y0))
    .sort((a, b) => a - b);
  const medianH = heights[Math.floor(heights.length / 2)] ?? 16;
  const sorted = [...cleanWords].sort(
    (a, b) => (a.bbox.y0 + a.bbox.y1) / 2 - (b.bbox.y0 + b.bbox.y1) / 2,
  );

  const lines: VisualLine[] = [];
  for (const w of sorted) {
    const yc = (w.bbox.y0 + w.bbox.y1) / 2;
    const prev = lines[lines.length - 1];
    if (prev && Math.abs(yc - prev.yCenter) <= medianH * 0.65) {
      prev.words.push(w);
      prev.y0 = Math.min(prev.y0, w.bbox.y0);
      prev.y1 = Math.max(prev.y1, w.bbox.y1);
      prev.yCenter = (prev.y0 + prev.y1) / 2;
    } else {
      lines.push({
        words: [w],
        y0: w.bbox.y0,
        y1: w.bbox.y1,
        yCenter: yc,
        text: "",
      });
    }
  }

  for (const ln of lines) {
    ln.words.sort((a, b) => a.bbox.x0 - b.bbox.x0);
    // Preserve wide horizontal gaps as double-spaces so column splits remain visible.
    const parts: string[] = [];
    for (let i = 0; i < ln.words.length; i++) {
      const curr = ln.words[i]!;
      if (i > 0) {
        const prev = ln.words[i - 1]!;
        const gap = curr.bbox.x0 - prev.bbox.x1;
        const h = Math.max(6, curr.bbox.y1 - curr.bbox.y0);
        parts.push(gap > h * 1.1 ? "  " : " ");
      }
      parts.push(curr.text.trim());
    }
    ln.text = parts.join("");
  }
  return lines;
}

interface ColumnSpan<T> {
  value: T;
  x0: number;
  x1: number;
  leftBound: number;
  rightBound: number;
}

function finalizeBounds<T>(cols: Array<{ value: T; x0: number; x1: number }>): ColumnSpan<T>[] {
  const sorted = [...cols].sort((a, b) => (a.x0 + a.x1) / 2 - (b.x0 + b.x1) / 2);
  return sorted.map((col, idx) => {
    const prev = sorted[idx - 1];
    const next = sorted[idx + 1];
    const firstColSpan = Math.max(40, col.x1 - col.x0);
    const leftBound = prev ? (prev.x1 + col.x0) / 2 : col.x0 - firstColSpan * 0.4;
    const rightBound = next ? (col.x1 + next.x0) / 2 : Number.POSITIVE_INFINITY;
    return { ...col, leftBound, rightBound };
  });
}

function extractTimeColumnHeaders(
  line: VisualLine,
): ColumnSpan<TimeSlot>[] | null {
  // Build character-offset map for line.text to recover exact word bounding boxes per match.
  const wordRanges: Array<{ start: number; end: number; word: OcrWord }> = [];
  let cursor = 0;
  for (let i = 0; i < line.words.length; i++) {
    const w = line.words[i]!;
    if (i > 0) {
      const prev = line.words[i - 1]!;
      const gap = w.bbox.x0 - prev.bbox.x1;
      const h = Math.max(6, w.bbox.y1 - w.bbox.y0);
      cursor += gap > h * 1.1 ? 2 : 1;
    }
    const t = w.text.trim();
    wordRanges.push({ start: cursor, end: cursor + t.length, word: w });
    cursor += t.length;
  }

  const cols: Array<{ value: TimeSlot; x0: number; x1: number }> = [];
  const regex = new RegExp(TIME_RANGE.source, "gi");
  let m: RegExpExecArray | null;
  let leftover = line.text;
  while ((m = regex.exec(line.text)) !== null) {
    const slot = parseSlotMatch(m[1]!, m[2], m[3], m[4]!, m[5], m[6], true);
    if (!slot) continue;
    const mStart = m.index;
    const mEnd = m.index + m[0].length;
    const matchedWords = wordRanges.filter((r) => r.end > mStart && r.start < mEnd);
    if (matchedWords.length === 0) continue;
    const x0 = Math.min(...matchedWords.map((r) => r.word.bbox.x0));
    const x1 = Math.max(...matchedWords.map((r) => r.word.bbox.x1));
    cols.push({ value: slot, x0, x1 });
    leftover = leftover.replace(m[0], " ");
  }

  if (cols.length >= 2 && !/[A-Za-z]{4,}/.test(leftover.replace(HEADER_WORDS, ""))) {
    return finalizeBounds(cols);
  }
  return null;
}

function extractDayColumnHeaders(line: VisualLine): ColumnSpan<LectureDay>[] | null {
  const cols: Array<{ value: LectureDay; x0: number; x1: number }> = [];
  for (const w of line.words) {
    const d = dayIndexOf(w.text);
    if (d !== null && !cols.some((c) => c.value === d)) {
      cols.push({ value: d, x0: w.bbox.x0, x1: w.bbox.x1 });
    }
  }
  if (cols.length >= 3) return finalizeBounds(cols);
  return null;
}

function wordsInColumn(words: OcrWord[], col: ColumnSpan<unknown>): string {
  const inCol = words.filter((w) => {
    const xc = (w.bbox.x0 + w.bbox.x1) / 2;
    return xc >= col.leftBound && xc < col.rightBound;
  });
  if (inCol.length === 0) return "";
  // Keep multi-line cell text separated by " | " so parseDetails treats subject / teacher / room cleanly.
  const subLines = clusterLines(inCol);
  return subLines.map((l) => l.text.trim()).filter(Boolean).join(" | ");
}

export function detectFirstGridColumnLeft(words: OcrWord[]): number | null {
  const lines = clusterLines(words);
  for (const ln of lines) {
    const tc = extractTimeColumnHeaders(ln);
    if (tc && tc[0]) return tc[0].leftBound;
    const dc = extractDayColumnHeaders(ln);
    if (dc && dc[0]) return dc[0].leftBound;
  }
  return null;
}

/**
 * Reconstructs a 2D timetable grid from OCR words with bounding boxes so multi-line cells
 * inside grid boxes stay together and columns align even without pipes/tabs.
 * Falls back to `parseTimetableText` when no 2D grid header is detected.
 */
export function parseTimetableWords(
  words: OcrWord[],
  rawText: string,
  fallbackDay: LectureDay = 1,
): LectureDraft[] {
  const lines = clusterLines(words);
  if (lines.length === 0) return parseTimetableText(rawText, fallbackDay);

  const heights = lines.map((l) => Math.max(8, l.y1 - l.y0)).sort((a, b) => a - b);
  const medianLineH = heights[Math.floor(heights.length / 2)] ?? 16;

  // Find either a Time-Header grid or a Day-Header grid.
  let timeHeaderIdx = -1;
  let timeCols: ColumnSpan<TimeSlot>[] | null = null;
  let dayHeaderIdx = -1;
  let dayCols: ColumnSpan<LectureDay>[] | null = null;

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i]!;
    const tc = extractTimeColumnHeaders(ln);
    if (tc) {
      timeHeaderIdx = i;
      timeCols = tc;
      break;
    }
    const dc = extractDayColumnHeaders(ln);
    if (dc) {
      dayHeaderIdx = i;
      dayCols = dc;
      break;
    }
  }

  const drafts: LectureDraft[] = [];

  if (timeCols && timeHeaderIdx >= 0) {
    const firstColLeft = timeCols[0]!.leftBound;
    // Detect row anchors (day labels in the left column) using vertical midpoints so
    // vertically-centered row labels capture all multi-line cells above and below them.
    const rowAnchors: Array<{ day: LectureDay; yCenter: number }> = [];
    for (let i = timeHeaderIdx + 1; i < lines.length; i++) {
      const ln = lines[i]!;
      const leftText = ln.words
        .filter((w) => (w.bbox.x0 + w.bbox.x1) / 2 < firstColLeft + 30)
        .map((w) => w.text)
        .join(" ");
      const rowDay = dayIndexOf(leftText) ?? dayIndexOf(ln.words[0]?.text ?? "");
      if (rowDay !== null) {
        rowAnchors.push({ day: rowDay, yCenter: ln.yCenter });
      }
    }

    const headerBottom = lines[timeHeaderIdx]!.y1;
    const bodyWords = lines
      .slice(timeHeaderIdx + 1)
      .flatMap((ln) => ln.words)
      .filter((w) => (w.bbox.x0 + w.bbox.x1) / 2 >= firstColLeft);

    const medianStep =
      rowAnchors.length >= 2
        ? rowAnchors
            .slice(1)
            .map((a, idx) => a.yCenter - rowAnchors[idx]!.yCenter)
            .sort((a, b) => a - b)[Math.floor((rowAnchors.length - 1) / 2)]!
        : Number.POSITIVE_INFINITY;

    for (let r = 0; r < rowAnchors.length; r++) {
      const anchor = rowAnchors[r]!;
      const prev = rowAnchors[r - 1];
      const next = rowAnchors[r + 1];
      const topBound = prev ? (prev.yCenter + anchor.yCenter) / 2 : headerBottom;
      const bottomBound = next
        ? (anchor.yCenter + next.yCenter) / 2
        : Number.isFinite(medianStep)
          ? anchor.yCenter + medianStep * 0.55
          : Number.POSITIVE_INFINITY;
      const rowWords = bodyWords.filter((w) => {
        const yc = (w.bbox.y0 + w.bbox.y1) / 2;
        return yc >= topBound && yc < bottomBound;
      });
      for (const col of timeCols) {
        const cellText = wordsInColumn(rowWords, col);
        if (!cellText) continue;
        const details = parseDetails(cellText);
        if (details.subject && !NOT_A_LECTURE.test(details.subject)) {
          drafts.push({ ...details, day: anchor.day, ...col.value });
        }
      }
    }
  } else if (dayCols && dayHeaderIdx >= 0) {
    const firstColLeft = dayCols[0]!.leftBound;
    // Detect time-slot row anchors using vertical midpoints.
    const rowAnchors: Array<{ slot: TimeSlot; yCenter: number }> = [];
    for (let i = dayHeaderIdx + 1; i < lines.length; i++) {
      const ln = lines[i]!;
      const leftText = ln.words
        .filter((w) => (w.bbox.x0 + w.bbox.x1) / 2 < firstColLeft + 30)
        .map((w) => w.text)
        .join(" ");
      const leftSlot = findTimeSlots(leftText, true).slots[0] ?? null;
      if (leftSlot) {
        rowAnchors.push({ slot: leftSlot, yCenter: ln.yCenter });
      }
    }

    const headerBottom = lines[dayHeaderIdx]!.y1;
    const bodyWords = lines
      .slice(dayHeaderIdx + 1)
      .flatMap((ln) => ln.words)
      .filter((w) => (w.bbox.x0 + w.bbox.x1) / 2 >= firstColLeft);

    const medianStep =
      rowAnchors.length >= 2
        ? rowAnchors
            .slice(1)
            .map((a, idx) => a.yCenter - rowAnchors[idx]!.yCenter)
            .sort((a, b) => a - b)[Math.floor((rowAnchors.length - 1) / 2)]!
        : Number.POSITIVE_INFINITY;

    for (let r = 0; r < rowAnchors.length; r++) {
      const anchor = rowAnchors[r]!;
      const prev = rowAnchors[r - 1];
      const next = rowAnchors[r + 1];
      const topBound = prev ? (prev.yCenter + anchor.yCenter) / 2 : headerBottom;
      const bottomBound = next
        ? (anchor.yCenter + next.yCenter) / 2
        : Number.isFinite(medianStep)
          ? anchor.yCenter + medianStep * 0.55
          : Number.POSITIVE_INFINITY;
      const rowWords = bodyWords.filter((w) => {
        const yc = (w.bbox.y0 + w.bbox.y1) / 2;
        return yc >= topBound && yc < bottomBound;
      });
      for (const col of dayCols) {
        const cellText = wordsInColumn(rowWords, col);
        if (!cellText) continue;
        const details = parseDetails(cellText);
        if (details.subject && !NOT_A_LECTURE.test(details.subject)) {
          drafts.push({ ...details, day: col.value, ...anchor.slot });
        }
      }
    }
  }

  if (drafts.length > 0) return drafts;
  const reconstructedText = lines.map((l) => l.text).join("\n");
  const fromLines = parseTimetableText(reconstructedText, fallbackDay);
  return fromLines.length > 0 ? fromLines : parseTimetableText(rawText, fallbackDay);
}
