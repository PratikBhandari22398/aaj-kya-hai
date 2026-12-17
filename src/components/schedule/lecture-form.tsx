import { useId, useState, type FormEvent } from "react";
import { useT } from "@/lib/i18n";
import * as Dialog from "@radix-ui/react-dialog";
import { TriangleAlert, X } from "lucide-react";
import {
  dayNames,
  lectureColors,
  type Lecture,
  type LectureColor,
  type LectureDay,
  type LectureInput,
} from "@/data/lectures";
import { findOverlaps, isValidTimeRange, timeRange } from "@/lib/schedule";

function FormBody({
  lecture,
  lectures,
  defaultDay,
  onSave,
}: {
  lecture: Lecture | null;
  lectures: Lecture[];
  defaultDay: LectureDay;
  onSave: (input: LectureInput, id?: string) => void;
}) {
  const t = useT();
  const id = useId();
  const [subject, setSubject] = useState(lecture?.subject ?? "");
  const [teacher, setTeacher] = useState(lecture?.teacher ?? "");
  const [room, setRoom] = useState(lecture?.room ?? "");
  const [day, setDay] = useState<LectureDay>(lecture?.day ?? defaultDay);
  const [startTime, setStartTime] = useState(lecture?.startTime ?? "09:00");
  const [endTime, setEndTime] = useState(lecture?.endTime ?? "10:00");
  const [color, setColor] = useState<LectureColor>(
    lecture?.color ?? lectureColors[lectures.length % lectureColors.length] ?? "blue",
  );
  const [submitted, setSubmitted] = useState(false);

  const hasTimes = startTime !== "" && endTime !== "";
  const timesValid = hasTimes && isValidTimeRange(startTime, endTime);
  const overlaps = timesValid
    ? findOverlaps(lectures, { day, startTime, endTime }, lecture?.id)
    : [];
  const missingSubject = subject.trim() === "";

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (missingSubject || !timesValid) return;
    onSave(
      {
        subject: subject.trim(),
        teacher: teacher.trim(),
        room: room.trim(),
        day,
        startTime,
        endTime,
        color,
      },
      lecture?.id,
    );
  }

  return (
    <form className="lecture-form" onSubmit={submit} noValidate>
      <p className="eyebrow sheet-eyebrow form-eyebrow">
        {lecture ? t("EDIT LECTURE") : t("NEW LECTURE")}
      </p>
      <Dialog.Title>{lecture ? t("Edit lecture") : t("Add a lecture")}</Dialog.Title>
      <Dialog.Description>{t("It repeats every week on the day you pick.")}</Dialog.Description>

      <div className="form-field">
        <label htmlFor={`${id}-subject`}>{t("Subject")}</label>
        <input
          id={`${id}-subject`}
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          placeholder={t("e.g. Applied Physics")}
          maxLength={60}
          aria-invalid={submitted && missingSubject}
        />
        {submitted && missingSubject && (
          <p className="form-error" role="alert">
            {t("Add the subject name.")}
          </p>
        )}
      </div>
      <div className="form-row">
        <div className="form-field">
          <label htmlFor={`${id}-teacher`}>
            {t("Teacher")} <small>{t("optional")}</small>
          </label>
          <input
            id={`${id}-teacher`}
            value={teacher}
            onChange={(event) => setTeacher(event.target.value)}
            placeholder={t("e.g. Prof. Mehta")}
            maxLength={60}
          />
        </div>
        <div className="form-field">
          <label htmlFor={`${id}-room`}>
            {t("Room")} <small>{t("optional")}</small>
          </label>
          <input
            id={`${id}-room`}
            value={room}
            onChange={(event) => setRoom(event.target.value)}
            placeholder={t("e.g. B-103")}
            maxLength={30}
          />
        </div>
      </div>
      <div className="form-field">
        <label htmlFor={`${id}-day`}>{t("Day of week")}</label>
        <select
          id={`${id}-day`}
          value={day}
          onChange={(event) => setDay(Number(event.target.value) as LectureDay)}
        >
          {dayNames.map((name, index) => (
            <option key={name} value={index}>
              {t(name)}
            </option>
          ))}
        </select>
      </div>
      <div className="form-row">
        <div className="form-field">
          <label htmlFor={`${id}-start`}>{t("Start time")}</label>
          <input
            id={`${id}-start`}
            type="time"
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
          />
        </div>
        <div className="form-field">
          <label htmlFor={`${id}-end`}>{t("End time")}</label>
          <input
            id={`${id}-end`}
            type="time"
            value={endTime}
            onChange={(event) => setEndTime(event.target.value)}
            aria-invalid={!timesValid}
          />
        </div>
      </div>
      {!hasTimes && submitted && (
        <p className="form-error" role="alert">
          {t("Set both a start and an end time.")}
        </p>
      )}
      {hasTimes && !timesValid && (
        <p className="form-error" role="alert">
          {t("End time must be after the start time.")}
        </p>
      )}
      {overlaps.length > 0 && (
        <div className="form-warning" role="status">
          <TriangleAlert size={17} />
          <div>
            <strong>{t("Heads up: this overlaps with")}</strong>
            <ul>
              {overlaps.map((item) => (
                <li key={item.id}>
                  {item.subject} ({timeRange(item)})
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <fieldset className="form-field color-field">
        <legend>{t("Colour")}</legend>
        <div className="color-options">
          {lectureColors.map((option) => (
            <label key={option} className={`color-option ${option}`}>
              <input
                type="radio"
                name={`${id}-color`}
                value={option}
                checked={color === option}
                onChange={() => setColor(option)}
              />
              <span className="color-swatch" aria-hidden="true" />
              <span className="sr-only">{option}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" className="sheet-button">
        {overlaps.length > 0 ? t("Save anyway") : lecture ? t("Save changes") : t("Add lecture")}
      </button>
    </form>
  );
}

export function LectureForm({
  open,
  lecture,
  lectures,
  defaultDay,
  onSave,
  onClose,
}: {
  open: boolean;
  /** The lecture being edited, or null to add a new one. */
  lecture: Lecture | null;
  lectures: Lecture[];
  defaultDay: LectureDay;
  onSave: (input: LectureInput, id?: string) => void;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay" />
        <Dialog.Content className="lecture-sheet">
          <div className="sheet-handle" />
          <Dialog.Close className="sheet-close" aria-label={t("Close lecture form")}>
            <X size={20} />
          </Dialog.Close>
          {open && (
            <FormBody
              lecture={lecture}
              lectures={lectures}
              defaultDay={defaultDay}
              onSave={onSave}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
