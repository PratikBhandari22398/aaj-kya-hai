import { Check, ChevronRight, Clock3, MapPin } from "lucide-react";
import { useT } from "@/lib/i18n";
import { activeLectures, isCancelled, type DayLecture } from "@/lib/day-schedule";
import { formatTime, freeLabel, getFreeSlots, getStatus, toMinutes } from "@/lib/schedule";
import { ChangeBadge } from "./change-badge";
import { SubjectIcon, subjectTone } from "./subject-icon";

export function LectureTimeline({
  lectures,
  now,
  onOpen,
}: {
  lectures: DayLecture[];
  now: number;
  onOpen: (lecture: DayLecture) => void;
}) {
  const t = useT();
  const freeSlots = getFreeSlots(activeLectures(lectures));
  return (
    <ol className="timeline">
      {lectures.map((lecture) => {
        const status = isCancelled(lecture) ? "cancelled" : getStatus(lecture, now);
        const free = freeSlots.find((slot) => slot.beforeId === lecture.id);
        const freeNow = free !== undefined && now >= free.start && now < free.end;
        return (
          <li key={lecture.id} className="timeline-item">
            {free && (
              <div className={`break-row free-row${freeNow ? " free-now" : ""}`}>
                <span>{freeLabel(free, t)}</span>
                <span className="break-line" />
              </div>
            )}
            <div className={`lecture-row ${status}`}>
              <div className="time-column">
                <span>{formatTime(lecture.startTime)}</span>
                <small>{formatTime(lecture.endTime)}</small>
              </div>
              <div className="timeline-track">
                <span className="timeline-dot">
                  {status === "done" && <Check size={12} />}
                  {status === "ongoing" && <span />}
                </span>
              </div>
              <button
                className={`lecture-card ${subjectTone(lecture)}`}
                onClick={() => onOpen(lecture)}
                aria-label={t("View {subject} details", { subject: lecture.subject })}
              >
                <SubjectIcon lecture={lecture} />
                <div className="lecture-copy">
                  <div className="lecture-title">
                    <h3>{lecture.subject}</h3>
                    <ChangeBadge change={lecture.change} />
                    {status === "ongoing" && (
                      <span className="live-badge">
                        <span />
                        {t("LIVE NOW")}
                      </span>
                    )}
                  </div>
                  {lecture.teacher && <p>{lecture.teacher}</p>}
                  <div className="lecture-meta">
                    {lecture.room && (
                      <span>
                        <MapPin size={13} />
                        {lecture.room}
                      </span>
                    )}
                    <span className="mobile-duration">
                      <Clock3 size={13} />
                      {t("{n} min", { n: toMinutes(lecture.endTime) - toMinutes(lecture.startTime) })}
                    </span>
                  </div>
                </div>
                <span className="lecture-end">
                  {status === "done" ? (
                    <span className="done-label">
                      <Check size={14} />
                      <span>{t("Done")}</span>
                    </span>
                  ) : (
                    <ChevronRight size={18} />
                  )}
                </span>
              </button>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
