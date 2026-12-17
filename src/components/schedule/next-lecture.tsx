import type { ReactNode } from "react";
import { useT } from "@/lib/i18n";
import { ArrowUpRight, Clock3, MapPin, UserRound } from "lucide-react";
import type { DayLecture } from "@/lib/day-schedule";
import { ChangeBadge } from "./change-badge";
import { formatDuration, minutesLeft, startsIn, timeRange } from "@/lib/schedule";
import { SubjectIcon } from "./subject-icon";

function HeroCard({
  lecture,
  variant,
  eyebrow,
  label,
  badge,
  note,
  onOpen,
}: {
  lecture: DayLecture;
  variant: "next" | "ongoing";
  eyebrow: string;
  label: string;
  badge: ReactNode;
  note: string;
  onOpen: (lecture: DayLecture) => void;
}) {
  const t = useT();
  return (
    <button
      className={`next-card ${variant}-card`}
      onClick={() => onOpen(lecture)}
      aria-label={label}
    >
      <div className="next-top">
        <span className="eyebrow">
          <span className="tiny-dot" /> {eyebrow}
        </span>
        <span className="countdown" aria-live="polite">
          <Clock3 size={14} /> {badge}
        </span>
      </div>
      <div className="next-body">
        <div className="next-copy">
          <h2>{lecture.subject}</h2>
          <ChangeBadge change={lecture.change} />
          {lecture.teacher && (
            <p className="teacher">
              <UserRound size={16} />
              {lecture.teacher}
            </p>
          )}
          <div className="next-meta">
            {lecture.room && (
              <span>
                <MapPin size={17} />
                {lecture.room}
              </span>
            )}
            <span>
              <Clock3 size={17} />
              {timeRange(lecture)}
            </span>
          </div>
        </div>
        <SubjectIcon lecture={lecture} className="next-subject-icon" />
      </div>
      <div className="next-bottom">
        <span>{note}</span>
        <span className="detail-link">
          {t("View details")} <ArrowUpRight size={17} />
        </span>
      </div>
    </button>
  );
}

export function NextLecture({
  lecture,
  now,
  onOpen,
}: {
  lecture: DayLecture;
  now: number;
  onOpen: (lecture: DayLecture) => void;
}) {
  const t = useT();
  return (
    <HeroCard
      lecture={lecture}
      variant="next"
      eyebrow={t("NEXT LECTURE")}
      label={t("View next lecture: {subject}", { subject: lecture.subject })}
      badge={t("Starts in {time}", { time: formatDuration(startsIn(lecture, now), t) })}
      note={t("A little heads-up. You've got this.")}
      onOpen={onOpen}
    />
  );
}

export function OngoingLecture({
  lecture,
  now,
  onOpen,
}: {
  lecture: DayLecture;
  now: number;
  onOpen: (lecture: DayLecture) => void;
}) {
  const t = useT();
  return (
    <HeroCard
      lecture={lecture}
      variant="ongoing"
      eyebrow={t("ONGOING NOW")}
      label={t("View ongoing now: {subject}", { subject: lecture.subject })}
      badge={t("{time} left", { time: formatDuration(minutesLeft(lecture, now), t) })}
      note={t("You're in the middle of it. Stay with it.")}
      onOpen={onOpen}
    />
  );
}
