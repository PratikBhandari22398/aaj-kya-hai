import { Megaphone, PartyPopper, Sparkles } from "lucide-react";
import {
  activeLectures,
  changeBanner,
  type DayLecture,
  type DaySchedule,
} from "@/lib/day-schedule";
import { useT } from "@/lib/i18n";
import { LectureTimeline } from "./lecture-timeline";

/** One day's timeline with free gaps. Pass `now` only for today; other days show no status. */
export function DayView({
  title,
  dayName,
  when,
  day,
  editable,
  now = -1,
  onOpen,
}: {
  title: string;
  dayName: string;
  /** How the banner names the day, such as "tomorrow" or "on Friday". */
  when: string;
  day: DaySchedule;
  editable: boolean;
  now?: number;
  onOpen: (lecture: DayLecture) => void;
}) {
  const t = useT();
  const count = activeLectures(day.lectures).length;
  const banner = changeBanner(day, when, t);
  return (
    <section className="schedule-section day-view">
      <div className="section-heading">
        <div>
          <h2>
            {title}{" "}
            <span>{t(count === 1 ? "{n} lecture" : "{n} lectures", { n: count })}</span>
          </h2>
        </div>
      </div>
      {banner && !day.holiday && (
        <p className="change-banner" role="status">
          <Megaphone size={18} /> {banner}
        </p>
      )}
      {day.holiday ? (
        <div className="day-empty">
          <PartyPopper size={22} />
          <strong>
            {t("Holiday")}
            {day.holiday.name ? `: ${day.holiday.name}` : ""}
          </strong>
          <span>{t("No lectures {when}.", { when: t(when) })}</span>
        </div>
      ) : day.lectures.length > 0 ? (
        <LectureTimeline lectures={day.lectures} now={now} onOpen={onOpen} />
      ) : (
        <div className="day-empty">
          <Sparkles size={20} />
          <strong>{t("Nothing on {day}.", { day: t(dayName) })}</strong>
          <span>{editable ? t("A free day. Tap + to add a lecture here.") : t("A free day.")}</span>
        </div>
      )}
    </section>
  );
}
