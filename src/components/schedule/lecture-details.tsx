import { useState, type FormEvent } from "react";
import { useT } from "@/lib/i18n";
import * as Dialog from "@radix-ui/react-dialog";
import { CalendarDays, Clock3, MapPin, Pencil, Trash2, UserRound, X } from "lucide-react";
import { changeKinds, type ChangeKind, type LectureChangeInput } from "@/data/changes";
import { dayNames, type Lecture } from "@/data/lectures";
import { formatDateKey, type DayLecture } from "@/lib/day-schedule";
import { getStatus, isValidTimeRange, timeRange, type Clock } from "@/lib/schedule";
import { ChangeBadge } from "./change-badge";
import { SubjectIcon } from "./subject-icon";

const kindLabels: Record<ChangeKind, string> = {
  cancelled: "Cancel",
  rescheduled: "Reschedule",
  substituted: "Substitute",
};

function statusLabel(lecture: DayLecture, clock: Clock, todayKey: string): string {
  if (lecture.date !== todayKey) return formatDateKey(lecture.date).toUpperCase();
  if (lecture.change?.kind === "cancelled") return "CANCELLED TODAY";
  const status = getStatus(lecture, clock.minutes);
  return status === "ongoing" ? "LIVE NOW" : status.toUpperCase();
}

/** Editors mark one date as cancelled, rescheduled or substituted; the weekly lecture stays. */
function ChangeEditor({
  lecture,
  onSave,
  onRemove,
}: {
  lecture: DayLecture;
  onSave: (input: LectureChangeInput) => void;
  onRemove: (id: string) => void;
}) {
  const t = useT();
  const weekly = lecture.original ?? lecture;
  const [kind, setKind] = useState<ChangeKind | null>(lecture.change?.kind ?? null);
  const [startTime, setStartTime] = useState(lecture.change?.newStartTime ?? weekly.startTime);
  const [endTime, setEndTime] = useState(lecture.change?.newEndTime ?? weekly.endTime);
  const [room, setRoom] = useState(lecture.change?.newRoom ?? weekly.room);
  const [teacher, setTeacher] = useState(lecture.change?.newTeacher ?? "");
  const [submitted, setSubmitted] = useState(false);
  const timeError = kind === "rescheduled" && !isValidTimeRange(startTime, endTime);
  const teacherError = kind === "substituted" && teacher.trim() === "";

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!kind || timeError || teacherError) return;
    onSave({
      lectureId: weekly.id,
      date: lecture.date,
      kind,
      newStartTime: kind === "rescheduled" ? startTime : null,
      newEndTime: kind === "rescheduled" ? endTime : null,
      newRoom: kind === "rescheduled" ? room.trim() || null : null,
      newTeacher: kind === "substituted" ? teacher.trim() : null,
    });
  }

  return (
    <form className="change-editor" onSubmit={submit} noValidate>
      <h3>{t("Just for {date}", { date: formatDateKey(lecture.date) })}</h3>
      <p>{t("The weekly timetable stays the same. Everyone in the class sees this change.")}</p>
      <div className="choice-options" role="group" aria-label={t("Change for this date")}>
        {changeKinds.map((option) => (
          <label key={option} className={`choice-option ${option}`}>
            <input
              type="radio"
              name="change-kind"
              checked={kind === option}
              onChange={() => setKind(option)}
            />
            <span>{t(kindLabels[option])}</span>
          </label>
        ))}
      </div>
      {kind === "rescheduled" && (
        <>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="change-start">{t("New start time")}</label>
              <input
                id="change-start"
                type="time"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="change-end">{t("New end time")}</label>
              <input
                id="change-end"
                type="time"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                aria-invalid={timeError}
              />
            </div>
          </div>
          {timeError && (
            <p className="form-error" role="alert">
              {t("End time must be after the start time.")}
            </p>
          )}
          <div className="form-field">
            <label htmlFor="change-room">{t("New room")}</label>
            <input
              id="change-room"
              value={room}
              maxLength={30}
              onChange={(event) => setRoom(event.target.value)}
            />
          </div>
        </>
      )}
      {kind === "substituted" && (
        <div className="form-field">
          <label htmlFor="change-teacher">{t("Substitute teacher")}</label>
          <input
            id="change-teacher"
            value={teacher}
            maxLength={60}
            onChange={(event) => setTeacher(event.target.value)}
            aria-invalid={submitted && teacherError}
          />
          {submitted && teacherError && (
            <p className="form-error" role="alert">
              {t("Add the substitute teacher's name.")}
            </p>
          )}
        </div>
      )}
      <div className="sheet-actions">
        <button type="submit" className="sheet-button" disabled={!kind}>
          {t("Save change")}
        </button>
        {lecture.change ? (
          <button
            type="button"
            className="sheet-button secondary"
            onClick={() => lecture.change && onRemove(lecture.change.id)}
          >
            {t("Back to normal")}
          </button>
        ) : (
          <span />
        )}
      </div>
    </form>
  );
}

function DetailsBody({
  lecture,
  clock,
  todayKey,
  editable,
  onEdit,
  onDelete,
  onSaveChange,
  onRemoveChange,
}: {
  lecture: DayLecture;
  clock: Clock;
  todayKey: string;
  editable: boolean;
  onEdit: (lecture: Lecture) => void;
  onDelete: (lecture: Lecture) => void;
  onSaveChange: (input: LectureChangeInput) => void;
  onRemoveChange: (id: string) => void;
}) {
  const t = useT();
  const [confirming, setConfirming] = useState(false);
  const weekly = lecture.original ?? lecture;
  const usually =
    lecture.change?.kind === "rescheduled"
      ? t("Usually {details}", {
          details: `${timeRange(weekly)}${weekly.room ? `, ${weekly.room}` : ""}`,
        })
      : lecture.change?.kind === "substituted" && weekly.teacher
        ? t("Usually {details}", { details: weekly.teacher })
        : null;
  return (
    <>
      <SubjectIcon lecture={lecture} />
      <p className="eyebrow sheet-eyebrow">
        {t("LECTURE DETAILS")} · {t(statusLabel(lecture, clock, todayKey))}
      </p>
      <Dialog.Title>{lecture.subject}</Dialog.Title>
      <Dialog.Description>
        {lecture.change ? (
          <>
            <ChangeBadge change={lecture.change} /> {formatDateKey(lecture.date)}
            {usually ? `. ${usually}.` : "."}
          </>
        ) : (
          t("Everything you need before heading to class.")
        )}
      </Dialog.Description>
      <dl className="detail-grid">
        <div>
          <dt>
            <UserRound size={18} />
            {t("Teacher")}
          </dt>
          <dd>{lecture.teacher || t("Not set")}</dd>
        </div>
        <div>
          <dt>
            <MapPin size={18} />
            {t("Room")}
          </dt>
          <dd>{lecture.room || t("Not set")}</dd>
        </div>
        <div>
          <dt>
            <Clock3 size={18} />
            {t("Time")}
          </dt>
          <dd>{timeRange(lecture)}</dd>
        </div>
        <div>
          <dt>
            <CalendarDays size={18} />
            {t("Day")}
          </dt>
          <dd>{t(dayNames[lecture.day])}</dd>
        </div>
      </dl>
      {!editable && <p className="sheet-note">{t("Only your class admins can change the timetable.")}</p>}
      {editable && (
        <>
          <ChangeEditor lecture={lecture} onSave={onSaveChange} onRemove={onRemoveChange} />
          <h3 className="weekly-heading">{t("Every week")}</h3>
          {confirming ? (
            <div className="delete-confirm" role="alert">
              <p>
                {t("Delete {subject} from the weekly timetable? This can't be undone.", {
                  subject: weekly.subject,
                })}
              </p>
              <div className="sheet-actions">
                <button className="sheet-button secondary" onClick={() => setConfirming(false)}>
                  {t("Keep it")}
                </button>
                <button className="sheet-button danger" onClick={() => onDelete(weekly)}>
                  {t("Yes, delete")}
                </button>
              </div>
            </div>
          ) : (
            <div className="sheet-actions">
              <button className="sheet-button secondary" onClick={() => onEdit(weekly)}>
                <Pencil size={16} /> {t("Edit")}
              </button>
              <button className="sheet-button danger-soft" onClick={() => setConfirming(true)}>
                <Trash2 size={16} /> {t("Delete")}
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}

export function LectureDetails({
  lecture,
  ...rest
}: {
  /** The lecture as it happens on the date it was opened from. */
  lecture: DayLecture | null;
  clock: Clock;
  todayKey: string;
  editable: boolean;
  onClose: () => void;
  onEdit: (lecture: Lecture) => void;
  onDelete: (lecture: Lecture) => void;
  onSaveChange: (input: LectureChangeInput) => void;
  onRemoveChange: (id: string) => void;
}) {
  const t = useT();
  const { onClose, ...body } = rest;
  return (
    <Dialog.Root
      open={lecture !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay" />
        <Dialog.Content className="lecture-sheet">
          <div className="sheet-handle" />
          <Dialog.Close className="sheet-close" aria-label={t("Close lecture details")}>
            <X size={20} />
          </Dialog.Close>
          {lecture && <DetailsBody key={`${lecture.id}-${lecture.date}`} lecture={lecture} {...body} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
