import { useState, type FormEvent } from "react";
import { useT } from "@/lib/i18n";
import * as Dialog from "@radix-ui/react-dialog";
import { PartyPopper, Trash2, X } from "lucide-react";
import type { Holiday, HolidayInput } from "@/data/changes";
import { formatDateKey } from "@/lib/day-schedule";

function HolidaysBody({
  holidays,
  editable,
  todayKey,
  onAdd,
  onRemove,
}: {
  holidays: Holiday[];
  editable: boolean;
  todayKey: string;
  onAdd: (input: HolidayInput) => void;
  onRemove: (id: string) => void;
}) {
  const t = useT();
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const lastDate = endDate || startDate;
  const error =
    startDate === ""
      ? t("Pick the holiday's date.")
      : lastDate < startDate
        ? t("The last day can't be before the first day.")
        : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (error) return;
    onAdd({ name, startDate, endDate: lastDate });
    setName("");
    setStartDate("");
    setEndDate("");
    setSubmitted(false);
  }

  return (
    <div className="lecture-form">
      <p className="eyebrow sheet-eyebrow form-eyebrow">{t("HOLIDAYS")}</p>
      <Dialog.Title>{t("Days with no lectures")}</Dialog.Title>
      <Dialog.Description>
        {t("On a holiday the whole class sees an empty day instead of the usual lectures.")}
      </Dialog.Description>
      {holidays.length === 0 ? (
        <p className="holiday-empty">{t("No holidays coming up.")}</p>
      ) : (
        <ul className="holiday-list">
          {holidays.map((holiday) => (
            <li key={holiday.id}>
              <PartyPopper size={18} />
              <div>
                <strong>{holiday.name || t("Holiday")}</strong>
                <span>
                  {formatDateKey(holiday.startDate)}
                  {holiday.endDate !== holiday.startDate && ` – ${formatDateKey(holiday.endDate)}`}
                </span>
              </div>
              {editable && (
                <button
                  type="button"
                  className="row-remove"
                  aria-label={t("Remove holiday {name}", {
                    name: holiday.name || formatDateKey(holiday.startDate),
                  })}
                  onClick={() => onRemove(holiday.id)}
                >
                  <Trash2 size={17} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {editable ? (
        <form onSubmit={submit} noValidate className="holiday-form">
          <h3>{t("Add a holiday")}</h3>
          <div className="form-field">
            <label htmlFor="holiday-name">
              {t("Name")} <small>{t("optional")}</small>
            </label>
            <input
              id="holiday-name"
              value={name}
              maxLength={60}
              placeholder={t("e.g. Diwali break")}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="holiday-start">{t("First day")}</label>
              <input
                id="holiday-start"
                type="date"
                min={todayKey}
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                aria-invalid={submitted && error !== null}
              />
            </div>
            <div className="form-field">
              <label htmlFor="holiday-end">
                {t("Last day")} <small>{t("optional")}</small>
              </label>
              <input
                id="holiday-end"
                type="date"
                min={startDate || todayKey}
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </div>
          </div>
          {submitted && error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="sheet-button">
            {t("Add holiday")}
          </button>
        </form>
      ) : (
        <p className="sheet-note">{t("Only your class admins can add holidays.")}</p>
      )}
    </div>
  );
}

export function HolidaysSheet({
  open,
  onClose,
  ...body
}: {
  open: boolean;
  holidays: Holiday[];
  editable: boolean;
  todayKey: string;
  onAdd: (input: HolidayInput) => void;
  onRemove: (id: string) => void;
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
          <Dialog.Close className="sheet-close" aria-label={t("Close holidays")}>
            <X size={20} />
          </Dialog.Close>
          {open && <HolidaysBody {...body} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
