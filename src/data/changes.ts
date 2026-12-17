// One-date schedule changes and holidays for a class, in the Supabase database.
// Members read them; the creator and admins write them (enforced by row-level security).
import { supabase } from "@/integrations/supabase/client";

export const changeKinds = ["cancelled", "rescheduled", "substituted"] as const;
export type ChangeKind = (typeof changeKinds)[number];

export interface LectureChange {
  id: string;
  lectureId: string;
  /** The one date this applies to, YYYY-MM-DD. */
  date: string;
  kind: ChangeKind;
  newStartTime: string | null;
  newEndTime: string | null;
  newRoom: string | null;
  newTeacher: string | null;
}
export type LectureChangeInput = Omit<LectureChange, "id">;

export interface Holiday {
  id: string;
  name: string;
  /** Inclusive, YYYY-MM-DD. */
  startDate: string;
  endDate: string;
}
export type HolidayInput = Omit<Holiday, "id">;

const time = (value: string | null) => (value ? value.slice(0, 5) : null);

export const changeStore = {
  /** Changes on or after `fromDate`; older ones no longer affect any screen. */
  async list(classId: string, fromDate: string): Promise<LectureChange[]> {
    const { data, error } = await supabase
      .from("lecture_changes")
      .select("id, lecture_id, change_date, kind, new_start_time, new_end_time, new_room, new_teacher")
      .eq("class_id", classId)
      .gte("change_date", fromDate)
      .order("change_date")
      .order("id");
    if (error) throw error;
    return data.map((row) => ({
      id: row.id,
      lectureId: row.lecture_id,
      date: row.change_date,
      kind: changeKinds.find((kind) => kind === row.kind) ?? "cancelled",
      newStartTime: time(row.new_start_time),
      newEndTime: time(row.new_end_time),
      newRoom: row.new_room,
      newTeacher: row.new_teacher,
    }));
  },
  /** One change per lecture per date: saving again replaces the earlier one. */
  async save(classId: string, input: LectureChangeInput): Promise<void> {
    const { error } = await supabase.from("lecture_changes").upsert(
      {
        class_id: classId,
        lecture_id: input.lectureId,
        change_date: input.date,
        kind: input.kind,
        new_start_time: input.newStartTime,
        new_end_time: input.newEndTime,
        new_room: input.newRoom,
        new_teacher: input.newTeacher,
      },
      { onConflict: "lecture_id,change_date" },
    );
    if (error) throw error;
  },
  async remove(id: string): Promise<void> {
    const { error } = await supabase.from("lecture_changes").delete().eq("id", id);
    if (error) throw error;
  },
};

export const holidayStore = {
  /** Holidays that end on or after `fromDate`. */
  async list(classId: string, fromDate: string): Promise<Holiday[]> {
    const { data, error } = await supabase
      .from("holidays")
      .select("id, name, start_date, end_date")
      .eq("class_id", classId)
      .gte("end_date", fromDate)
      .order("start_date")
      .order("id");
    if (error) throw error;
    return data.map((row) => ({
      id: row.id,
      name: row.name,
      startDate: row.start_date,
      endDate: row.end_date,
    }));
  },
  async create(classId: string, input: HolidayInput): Promise<void> {
    const { error } = await supabase.from("holidays").insert({
      class_id: classId,
      name: input.name.trim(),
      start_date: input.startDate,
      end_date: input.endDate,
    });
    if (error) throw error;
  },
  async remove(id: string): Promise<void> {
    const { error } = await supabase.from("holidays").delete().eq("id", id);
    if (error) throw error;
  },
};
