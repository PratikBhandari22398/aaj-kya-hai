import { Plus, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n";
import { dayNames, weekOrder, type LectureDay } from "@/data/lectures";
import { isValidTimeRange } from "@/lib/schedule";
import type { LectureDraft } from "@/lib/timetable-parser";

export interface ReviewRow extends LectureDraft {
  key: number;
}

export function rowProblems(row: LectureDraft): { subject: boolean; time: boolean } {
  return {
    subject: row.subject.trim() === "",
    time: !row.startTime || !row.endTime || !isValidTimeRange(row.startTime, row.endTime),
  };
}

/** The editable table of lectures read from a photo. Every cell can be corrected. */
export function ReviewTable({
  rows,
  showProblems,
  onChange,
  onRemove,
  onAdd,
}: {
  rows: ReviewRow[];
  showProblems: boolean;
  onChange: (key: number, patch: Partial<LectureDraft>) => void;
  onRemove: (key: number) => void;
  onAdd: () => void;
}) {
  const t = useT();
  return (
    <div className="review-table-wrap">
      <div className="review-scroll">
        <table className="review-table">
          <thead>
            <tr>
              <th scope="col">{t("Subject")}</th>
              <th scope="col">{t("Teacher")}</th>
              <th scope="col">{t("Room")}</th>
              <th scope="col">{t("Day")}</th>
              <th scope="col">{t("Start")}</th>
              <th scope="col">{t("End")}</th>
              <th scope="col">
                <span className="sr-only">{t("Remove")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const problems = rowProblems(row);
              const n = index + 1;
              return (
                <tr key={row.key}>
                  <td className="cell-wide">
                    <input
                      aria-label={`Subject, row ${n}`}
                      value={row.subject}
                      maxLength={60}
                      aria-invalid={showProblems && problems.subject}
                      onChange={(event) => onChange(row.key, { subject: event.target.value })}
                    />
                  </td>
                  <td className="cell-wide">
                    <input
                      aria-label={`Teacher, row ${n}`}
                      value={row.teacher}
                      maxLength={60}
                      onChange={(event) => onChange(row.key, { teacher: event.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      aria-label={`Room, row ${n}`}
                      value={row.room}
                      maxLength={30}
                      onChange={(event) => onChange(row.key, { room: event.target.value })}
                    />
                  </td>
                  <td>
                    <select
                      aria-label={`Day, row ${n}`}
                      value={row.day}
                      onChange={(event) =>
                        onChange(row.key, { day: Number(event.target.value) as LectureDay })
                      }
                    >
                      {weekOrder.map((day) => (
                        <option key={day} value={day}>
                          {dayNames[day].slice(0, 3)}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      type="time"
                      aria-label={`Start time, row ${n}`}
                      value={row.startTime}
                      aria-invalid={showProblems && problems.time}
                      onChange={(event) => onChange(row.key, { startTime: event.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      type="time"
                      aria-label={`End time, row ${n}`}
                      value={row.endTime}
                      aria-invalid={showProblems && problems.time}
                      onChange={(event) => onChange(row.key, { endTime: event.target.value })}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="row-remove"
                      aria-label={`Delete row ${n}`}
                      onClick={() => onRemove(row.key)}
                    >
                      <Trash2 size={17} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <button type="button" className="add-row" onClick={onAdd}>
        <Plus size={16} /> {t("Add row")}
      </button>
    </div>
  );
}
