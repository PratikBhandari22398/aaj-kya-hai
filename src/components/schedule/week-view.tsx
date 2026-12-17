import { LayoutGrid, List } from "lucide-react";
import { useT } from "@/lib/i18n";
import { dayNames, weekOrder, type LectureDay } from "@/data/lectures";
import {
  activeLectures,
  formatDateKey,
  type DayLecture,
  type DaySchedule,
} from "@/lib/day-schedule";
import type { Clock } from "@/lib/schedule";
import { DayView } from "./day-view";
import { WeekGrid } from "./week-grid";

export type WeekMode = "day" | "grid";

export function WeekView({
  days,
  clock,
  selectedDay,
  mode,
  editable,
  onSelectDay,
  onModeChange,
  onOpen,
}: {
  /** The next seven days, indexed by weekday (Sunday first). */
  days: DaySchedule[];
  clock: Clock;
  selectedDay: LectureDay;
  mode: WeekMode;
  editable: boolean;
  onSelectDay: (day: LectureDay) => void;
  onModeChange: (mode: WeekMode) => void;
  onOpen: (lecture: DayLecture) => void;
}) {
  const t = useT();
  const selected = days[selectedDay];
  return (
    <div className="week-view">
      <div className="week-toolbar">
        <p>{mode === "grid" ? t("Your week, all at once.") : t("Your week, one day at a time.")}</p>
        <div className="view-toggle" role="group" aria-label={t("Week layout")}>
          <button aria-pressed={mode === "day"} onClick={() => onModeChange("day")}>
            <List size={15} /> {t("Day")}
          </button>
          <button aria-pressed={mode === "grid"} onClick={() => onModeChange("grid")}>
            <LayoutGrid size={15} /> {t("Grid")}
          </button>
        </div>
      </div>
      {mode === "grid" ? (
        <WeekGrid days={days} today={clock.day} onOpen={onOpen} />
      ) : (
        <>
          <div className="day-selector" role="group" aria-label={t("Day of the week")}>
            {weekOrder.map((day) => {
              const count = activeLectures(days[day]?.lectures ?? []).length;
              return (
                <button
                  key={day}
                  className={day === clock.day ? "is-today" : ""}
                  aria-pressed={day === selectedDay}
                  aria-current={day === clock.day ? "date" : undefined}
                  aria-label={`${t(dayNames[day])}${day === clock.day ? ` (${t("today")})` : ""}, ${t(count === 1 ? "{n} lecture" : "{n} lectures", { n: count })}`}
                  onClick={() => onSelectDay(day)}
                >
                  <span>{t(dayNames[day].slice(0, 3))}</span>
                  <span className="day-count">{count}</span>
                </button>
              );
            })}
          </div>
          {selected && (
            <DayView
              title={
                selectedDay === clock.day
                  ? t("Today")
                  : `${t(dayNames[selectedDay])} · ${formatDateKey(selected.date)}`
              }
              dayName={dayNames[selectedDay]}
              when={
                selectedDay === clock.day
                  ? "today"
                  : t("on {day}", { day: t(dayNames[selectedDay]) })
              }
              day={selected}
              editable={editable}
              {...(selectedDay === clock.day ? { now: clock.minutes } : {})}
              onOpen={onOpen}
            />
          )}
        </>
      )}
    </div>
  );
}
