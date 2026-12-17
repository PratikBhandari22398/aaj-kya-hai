import { dayNames, weekOrder } from "@/data/lectures";
import { useT } from "@/lib/i18n";
import {
  activeLectures,
  isCancelled,
  type DayLecture,
  type DaySchedule,
} from "@/lib/day-schedule";
import { formatTime } from "@/lib/schedule";

/** A compact Monday-to-Sunday overview; every lecture opens its details. */
export function WeekGrid({
  days,
  today,
  onOpen,
}: {
  /** Indexed by weekday, Sunday first. */
  days: DaySchedule[];
  today: number;
  onOpen: (lecture: DayLecture) => void;
}) {
  const t = useT();
  return (
    <div className="week-grid-scroll">
      <div className="week-grid" role="list" aria-label={t("Weekly overview")}>
        {weekOrder.map((day) => {
          const schedule = days[day];
          const items = schedule?.lectures ?? [];
          const count = activeLectures(items).length;
          return (
            <section
              key={day}
              role="listitem"
              className={`week-column${day === today ? " is-today" : ""}`}
              aria-label={`${t(dayNames[day])}, ${t(count === 1 ? "{n} lecture" : "{n} lectures", { n: count })}`}
            >
              <h3>
                {t(dayNames[day].slice(0, 3))}
                <span className="day-count">{count}</span>
              </h3>
              {schedule?.holiday && <p className="week-free">{t("Holiday")}</p>}
              {!schedule?.holiday && items.length === 0 && <p className="week-free">{t("Free")}</p>}
              {items.map((lecture) => (
                <button
                  key={lecture.id}
                  className={`week-chip ${lecture.color}${isCancelled(lecture) ? " cancelled" : ""}`}
                  onClick={() => onOpen(lecture)}
                  aria-label={t("View {subject} details", { subject: lecture.subject })}
                >
                  <small>
                    {formatTime(lecture.startTime)} - {formatTime(lecture.endTime)}
                  </small>
                  <strong>{lecture.subject}</strong>
                  {lecture.change ? (
                    <span className={`chip-change ${lecture.change.kind}`}>
                      {t(lecture.change.kind === "substituted" ? "substitute" : lecture.change.kind)}
                    </span>
                  ) : (
                    lecture.room && <span>{lecture.room}</span>
                  )}
                </button>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
