import { ArrowRight, CalendarDays, Check, Coffee, Megaphone, Sparkles } from "lucide-react";
import { useT } from "@/lib/i18n";
import {
  activeLectures,
  changeBanner,
  type DayLecture,
  type DaySchedule,
} from "@/lib/day-schedule";
import {
  formatDuration,
  freeLabel,
  getFreeSlots,
  getNextLecture,
  getOngoingLecture,
  getStatus,
  toMinutes,
  type Clock,
} from "@/lib/schedule";
import { DayDone } from "./day-done";
import { LectureTimeline } from "./lecture-timeline";
import { NextLecture, OngoingLecture } from "./next-lecture";

/** The live Today screen: what's on now, what's next, and the day's timeline. */
export function TodayView({
  day,
  clock,
  upcoming,
  onOpen,
}: {
  day: DaySchedule;
  clock: Clock;
  /** The first lecture that takes place on a later day. */
  upcoming: { lecture: DayLecture; daysAway: number } | undefined;
  onOpen: (lecture: DayLecture) => void;
}) {
  const t = useT();
  const now = clock.minutes;
  const today = activeLectures(day.lectures);
  // The cards and free gaps only count lectures that actually take place.
  const ongoing = getOngoingLecture(today, now);
  const next = getNextLecture(today, now);
  const completed = today.filter((lecture) => getStatus(lecture, now) === "done").length;
  const totalMinutes = today.reduce(
    (sum, lecture) => sum + toMinutes(lecture.endTime) - toMinutes(lecture.startTime),
    0,
  );
  const nextFree = getFreeSlots(today).find((slot) => slot.end > now);
  const banner = changeBanner(day, "today", t);
  return (
    <>
      {banner && (
        <p className="change-banner" role="status">
          <Megaphone size={18} /> {banner}
        </p>
      )}
      <div className="hero-stack">
        {ongoing && <OngoingLecture lecture={ongoing} now={now} onOpen={onOpen} />}
        {next && <NextLecture lecture={next} now={now} onOpen={onOpen} />}
        {!ongoing && !next && (
          <DayDone
            hadLecturesToday={today.length > 0}
            {...(day.holiday ? { holidayName: day.holiday.name } : {})}
            upcoming={upcoming}
            onOpen={onOpen}
          />
        )}
      </div>
      {day.lectures.length > 0 && (
        <div className="schedule-layout">
          <section className="schedule-section">
            <div className="section-heading">
              <div>
                <h2>
                  {t("Today's lineup")}{" "}
                  <span>
                    {t(today.length === 1 ? "{n} lecture" : "{n} lectures", { n: today.length })}
                  </span>
                </h2>
                <p>{t("A little structure for your daily hustle.")}</p>
              </div>
              <div className="status-legend">
                <span>
                  <i className="legend-done" />
                  {t("Done")}
                </span>
                <span>
                  <i className="legend-live" />
                  {t("Live")}
                </span>
                <span>
                  <i className="legend-upcoming" />
                  {t("Next")}
                </span>
              </div>
            </div>
            <LectureTimeline lectures={day.lectures} now={now} onOpen={onOpen} />
            <div className="day-end">
              <span className="end-icon">
                <Check size={15} />
              </span>
              <span>{t("That's your day. Make it a good one.")}</span>
              <Sparkles size={15} />
            </div>
          </section>
          <aside className="day-sidebar">
            <section className="overview-card">
              <div className="aside-label">
                <CalendarDays size={16} /> {t("THE BIG PICTURE")}
              </div>
              <h3>{t("A day in a nutshell.")}</h3>
              <div className="overview-numbers">
                <div>
                  <strong>{today.length}</strong>
                  <span>{t(today.length === 1 ? "lecture today" : "lectures today")}</span>
                </div>
                <div>
                  <strong>
                    {Math.round(totalMinutes / 6) / 10}
                    <span>h</span>
                  </strong>
                  <span>{t("of learning")}</span>
                </div>
              </div>
              <div className="progress-label">
                <span>{t("Your progress")}</span>
                <strong>
                  {completed}/{today.length}
                </strong>
              </div>
              <div
                className="day-progress"
                role="progressbar"
                aria-label={t("Completed lectures")}
                aria-valuenow={completed}
                aria-valuemin={0}
                aria-valuemax={today.length}
              >
                <span
                  style={{ width: `${today.length ? (completed / today.length) * 100 : 0}%` }}
                />
              </div>
              <p>
                {today.length === 0
                  ? t("Everything is cancelled today.")
                  : completed === 0
                    ? t("Fresh start. You've got this.")
                    : completed === today.length
                      ? t("All done for today. Nicely done.")
                      : t("{n} down. Keep the momentum.", { n: completed })}
              </p>
            </section>
            <section className="break-card">
              <span className="coffee-icon">
                <Coffee size={26} />
              </span>
              <h3>{t("Don't forget to pause.")}</h3>
              {nextFree ? (
                <>
                  <p>{t("Grab a bite, stretch a little.")}</p>
                  <p>{freeLabel(nextFree, t)}</p>
                  <span className="break-time">
                    {t("{time} to recharge", {
                      time: formatDuration(nextFree.end - nextFree.start, t),
                    })}{" "}
                    <ArrowRight size={14} />
                  </span>
                </>
              ) : (
                <p>{t("No long gaps left today. Stretch between classes.")}</p>
              )}
            </section>
          </aside>
        </div>
      )}
    </>
  );
}
