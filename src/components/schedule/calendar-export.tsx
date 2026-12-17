import { useId, useState, type FormEvent } from "react";
import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { useT } from "@/lib/i18n";
import * as Dialog from "@radix-ui/react-dialog";
import { Download, X } from "lucide-react";
import type { Lecture } from "@/data/lectures";
import {
  alarmChoices,
  buildCalendar,
  kolkataDate,
  lecturesInSemester,
  type AlarmMinutes,
} from "@/lib/calendar-export";

function ExportBody({ lectures }: { lectures: Lecture[] }) {
  const t = useT();
  const id = useId();
  const [semesterEnd, setSemesterEnd] = useState("");
  const [alarmMinutes, setAlarmMinutes] = useState<AlarmMinutes>(10);
  const [submitted, setSubmitted] = useState(false);
  const [downloaded, setDownloaded] = useState<number | null>(null);
  const today = kolkataDate(new Date());
  const error =
    semesterEnd === ""
      ? t("Pick the last day of your semester.")
      : semesterEnd < today
        ? t("The semester end date can't be in the past.")
        : null;

  async function download(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (error) return;
    const options = { startDate: today, semesterEnd, alarmMinutes, createdAt: new Date() };
    const ics = buildCalendar(lectures, options);
    if (Capacitor.isNativePlatform()) {
      const saved = await Filesystem.writeFile({
        path: "aaj-kya-hai-timetable.ics",
        data: ics,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      await Share.share({
        title: "Aaj Kya Hai? Timetable",
        url: saved.uri,
        dialogTitle: t("Add to Calendar"),
      });
      setDownloaded(lecturesInSemester(lectures, options).length);
      return;
    }
    const url = URL.createObjectURL(
      new Blob([ics], { type: "text/calendar;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "aaj-kya-hai-timetable.ics";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDownloaded(lecturesInSemester(lectures, options).length);
  }

  return (
    <form className="lecture-form" onSubmit={download} noValidate>
      <p className="eyebrow sheet-eyebrow form-eyebrow">{t("ADD TO CALENDAR")}</p>
      <Dialog.Title>{t("Put your lectures in your calendar")}</Dialog.Title>
      <Dialog.Description>
        {t(
          "Download one file with all your lectures ({n}), repeating every week in India time (Asia/Kolkata).",
          { n: lectures.length },
        )}
      </Dialog.Description>
      <div className="form-field">
        <label htmlFor={`${id}-end`}>{t("Semester ends on")}</label>
        <input
          id={`${id}-end`}
          type="date"
          min={today}
          value={semesterEnd}
          onChange={(event) => {
            setSemesterEnd(event.target.value);
            setDownloaded(null);
          }}
          aria-invalid={submitted && error !== null}
        />
        {submitted && error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <fieldset className="form-field color-field">
        <legend>{t("Remind me before each lecture")}</legend>
        <div className="choice-options">
          {alarmChoices.map((minutes) => (
            <label key={minutes} className="choice-option">
              <input
                type="radio"
                name={`${id}-alarm`}
                value={minutes}
                checked={alarmMinutes === minutes}
                onChange={() => {
                  setAlarmMinutes(minutes);
                  setDownloaded(null);
                }}
              />
              <span>{t("{n} min", { n: minutes })}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" className="sheet-button">
        <Download size={18} /> {t("Download calendar file")}
      </button>
      {downloaded !== null && (
        <p className="export-done" role="status">
          {downloaded === 0
            ? t("No lectures fall before that date, so the file is empty. Pick a later date.")
            : t(
                downloaded === 1
                  ? "Downloaded {n} weekly lecture. Now open the file:"
                  : "Downloaded {n} weekly lectures. Now open the file:",
                { n: downloaded },
              )}
        </p>
      )}
      <div className="export-steps">
        <div>
          <h3>{t("On Android")}</h3>
          <ol>
            <li>{t("Tap the download notification, or find the file in the Files app.")}</li>
            <li>{t("Choose Google Calendar to open it.")}</li>
            <li>{t("Tap \"Add all\" and pick your calendar.")}</li>
          </ol>
        </div>
        <div>
          <h3>{t("On iPhone")}</h3>
          <ol>
            <li>{t("In Safari, tap the downloads arrow, then the file.")}</li>
            <li>{t("Tap \"Add All\".")}</li>
            <li>{t("Pick a calendar and tap \"Done\".")}</li>
          </ol>
        </div>
      </div>
    </form>
  );
}

/** Bottom sheet that exports the whole timetable as a weekly recurring .ics file. */
export function CalendarExport({
  open,
  lectures,
  onClose,
}: {
  open: boolean;
  lectures: Lecture[];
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
          <Dialog.Close className="sheet-close" aria-label={t("Close add to calendar")}>
            <X size={20} />
          </Dialog.Close>
          {open && <ExportBody lectures={lectures} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
