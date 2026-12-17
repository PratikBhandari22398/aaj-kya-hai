import { ChevronRight, Clock3, MapPin } from "lucide-react";
import { useT } from "@/lib/i18n";
import { dayNames } from "@/data/lectures";
import type { DayLecture } from "@/lib/day-schedule";
import { timeRange } from "@/lib/schedule";
import { SubjectIcon } from "./subject-icon";

/** Shown when nothing is left today: a wrap-up plus the next day's first lecture. */
export function DayDone({
  hadLecturesToday,
  holidayName,
  upcoming,
  onOpen,
}: {
  hadLecturesToday: boolean;
  /** Set on a holiday; an empty string is a holiday without a name. */
  holidayName?: string;
  upcoming: { lecture: DayLecture; daysAway: number } | undefined;
  onOpen: (lecture: DayLecture) => void;
}) {
  const t = useT();
  const when = upcoming
    ? upcoming.daysAway === 1
      ? t("Tomorrow")
      : upcoming.daysAway === 7
        ? t("Next {day}", { day: t(dayNames[upcoming.lecture.day]) })
        : t(dayNames[upcoming.lecture.day])
    : "";
  return (
    <section className="next-card day-done-card">
      <p className="eyebrow">
        <span className="tiny-dot" /> {t("ALL WRAPPED UP")}
      </p>
      <h2>
        {holidayName !== undefined
          ? `${t("Aaj chhutti hai 🎉")}${holidayName ? ` ${holidayName}` : ""}`
          : hadLecturesToday
            ? t("Aaj ke lectures khatam 🎉")
            : t("Aaj koi lecture nahi 🎉")}
      </h2>
      <p className="day-done-copy">
        {holidayName !== undefined
          ? t("It's a holiday. No lectures today.")
          : hadLecturesToday
            ? t("Close your books. You've earned a breather.")
            : t("Nothing on the timetable today. Enjoy the free day.")}
      </p>
      {upcoming ? (
        <button
          className={`up-next ${upcoming.lecture.color}`}
          onClick={() => onOpen(upcoming.lecture)}
          aria-label={t("View first lecture {when}: {subject}", {
            when: when.toLowerCase(),
            subject: upcoming.lecture.subject,
          })}
        >
          <SubjectIcon lecture={upcoming.lecture} />
          <span className="up-next-copy">
            <small>{t("FIRST UP · {when}", { when: when.toUpperCase() })}</small>
            <strong>{upcoming.lecture.subject}</strong>
            <span className="lecture-meta">
              <span>
                <Clock3 size={13} />
                {timeRange(upcoming.lecture)}
              </span>
              {upcoming.lecture.room && (
                <span>
                  <MapPin size={13} />
                  {upcoming.lecture.room}
                </span>
              )}
            </span>
          </span>
          <ChevronRight size={18} />
        </button>
      ) : (
        <p className="day-done-copy">{t("No other lectures on your timetable yet.")}</p>
      )}
    </section>
  );
}
