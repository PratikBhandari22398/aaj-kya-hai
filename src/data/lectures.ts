// The lecture data layer: the typed model plus `lectureStore`, backed by the Supabase
// database. Row-level security decides who may read or write, so nothing here checks roles.
// Only this file knows how lectures are stored; the rest of the app uses these methods.
import { supabase } from "@/integrations/supabase/client";

export type LectureDay = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const lectureColors = ["violet", "amber", "blue", "rose", "teal"] as const;
export type LectureColor = (typeof lectureColors)[number];

export interface Lecture {
  id: string;
  subject: string;
  teacher: string;
  room: string;
  /** Sunday is 0. */
  day: LectureDay;
  /** 24-hour HH:mm. */
  startTime: string;
  endTime: string;
  color: LectureColor;
}

export type LectureInput = Omit<Lecture, "id">;

export const dayNames = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/** Monday first, Sunday last. */
export const weekOrder: LectureDay[] = [1, 2, 3, 4, 5, 6, 0];

/** Where lectures lived before accounts existed; read once to move them into a class. */
const LEGACY_STORAGE_KEY = "aaj-kya-hai.lectures.v1";
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const COLUMNS = "id, subject, teacher, room, day, start_time, end_time, color";

export interface LectureRow {
  id: string;
  subject: string;
  teacher: string;
  room: string;
  day: number;
  start_time: string;
  end_time: string;
  color: string;
}

function toColor(value: unknown): LectureColor {
  return lectureColors.find((color) => color === value) ?? "blue";
}

/** Database times arrive as HH:mm:ss; the app works in HH:mm. */
export function rowToLecture(row: LectureRow): Lecture {
  return {
    id: row.id,
    subject: row.subject,
    teacher: row.teacher,
    room: row.room,
    day: Math.min(6, Math.max(0, row.day)) as LectureDay,
    startTime: row.start_time.slice(0, 5),
    endTime: row.end_time.slice(0, 5),
    color: toColor(row.color),
  };
}

export function lectureToRow(classId: string, input: LectureInput) {
  return {
    class_id: classId,
    subject: input.subject.trim(),
    teacher: input.teacher.trim(),
    room: input.room.trim(),
    day: input.day,
    start_time: input.startTime,
    end_time: input.endTime,
    color: input.color,
  };
}

function isLecture(value: unknown): value is Lecture {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  const day = item["day"];
  const startTime = item["startTime"];
  const endTime = item["endTime"];
  return (
    typeof item["subject"] === "string" &&
    item["subject"].trim() !== "" &&
    typeof item["teacher"] === "string" &&
    typeof item["room"] === "string" &&
    typeof day === "number" &&
    Number.isInteger(day) &&
    day >= 0 &&
    day <= 6 &&
    typeof startTime === "string" &&
    TIME_PATTERN.test(startTime) &&
    typeof endTime === "string" &&
    TIME_PATTERN.test(endTime) &&
    endTime > startTime &&
    lectureColors.includes(item["color"] as LectureColor)
  );
}

/** Lectures saved on this device before sign-in existed. */
export function readLocalLectures(): Lecture[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(LEGACY_STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isLecture) : [];
  } catch {
    return [];
  }
}

let moving: Promise<number> | null = null;

export const lectureStore = {
  async list(classId: string): Promise<Lecture[]> {
    const { data, error } = await supabase
      .from("lectures")
      .select(COLUMNS)
      .eq("class_id", classId)
      .order("day")
      .order("start_time")
      .order("id");
    if (error) throw error;
    return data.map(rowToLecture);
  },
  async create(classId: string, input: LectureInput): Promise<void> {
    const { error } = await supabase.from("lectures").insert(lectureToRow(classId, input));
    if (error) throw error;
  },
  async createMany(classId: string, inputs: LectureInput[]): Promise<void> {
    if (inputs.length === 0) return;
    const { error } = await supabase
      .from("lectures")
      .insert(inputs.map((input) => lectureToRow(classId, input)));
    if (error) throw error;
  },
  async update(classId: string, id: string, input: LectureInput): Promise<void> {
    const { error } = await supabase
      .from("lectures")
      .update(lectureToRow(classId, input))
      .eq("id", id);
    if (error) throw error;
  },
  async remove(id: string): Promise<void> {
    const { error } = await supabase.from("lectures").delete().eq("id", id);
    if (error) throw error;
  },
  /**
   * Moves lectures saved on this device into a class, then forgets the device copy.
   * Returns how many moved. Safe to call twice: the second call joins the first.
   */
  moveLocalLectures(classId: string): Promise<number> {
    moving ??= (async () => {
      const local = readLocalLectures();
      if (local.length === 0) return 0;
      await lectureStore.createMany(
        classId,
        local.map(({ id: _id, ...input }) => input),
      );
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      return local.length;
    })().finally(() => {
      moving = null;
    });
    return moving;
  },
};
