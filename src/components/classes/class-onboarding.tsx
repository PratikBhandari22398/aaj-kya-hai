import { useState, type FormEvent } from "react";
import { useT } from "@/lib/i18n";
import { Plus, Users } from "lucide-react";
import { classStore, normalizeJoinCode } from "@/data/classes";

/** Create a class or join one with a code. Calls onReady with the class to open. */
export function ClassOnboarding({
  localCount,
  onReady,
}: {
  /** Lectures saved on this device before sign-in, waiting to move into a class. */
  localCount: number;
  onReady: (classId: string) => void;
}) {
  const t = useT();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<string>, fallback: string) {
    setBusy(true);
    setError(null);
    try {
      onReady(await action());
    } catch {
      setError(fallback);
    } finally {
      setBusy(false);
    }
  }
  function create(event: FormEvent) {
    event.preventDefault();
    if (name.trim() === "") return setError(t("Give your class a name."));
    void run(() => classStore.create(name), t("We couldn't create the class. Please try again."));
  }
  function join(event: FormEvent) {
    event.preventDefault();
    if (normalizeJoinCode(code) === "") return setError(t("Type the join code you were given."));
    void run(
      async () => (await classStore.join(code)).id,
      t("We couldn't find a class with that code. Check it and try again."),
    );
  }

  return (
    <div className="onboarding">
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <form className="onboarding-card" onSubmit={create}>
        <span className="empty-icon">
          <Plus size={30} strokeWidth={1.6} />
        </span>
        <h2>{t("Create a class")}</h2>
        <p>
          {t("You'll get a join code and link to share. You decide who else can edit the timetable.")}
          {localCount > 0 &&
            ` ${t(
              localCount === 1
                ? "The {n} lecture saved on this device will move into it."
                : "The {n} lectures saved on this device will move into it.",
              { n: localCount },
            )}`}
        </p>
        <div className="form-field">
          <label htmlFor="class-name">{t("Class name")}</label>
          <input
            id="class-name"
            value={name}
            maxLength={60}
            placeholder={t("e.g. SY BSc Div A")}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <button type="submit" className="sheet-button" disabled={busy}>
          {t("Create class")}
        </button>
      </form>
      <form className="onboarding-card" onSubmit={join}>
        <span className="empty-icon">
          <Users size={30} strokeWidth={1.6} />
        </span>
        <h2>{t("Join a class")}</h2>
        <p>{t("Got a code from a classmate? Join to see the same timetable, kept up to date for you.")}</p>
        <div className="form-field">
          <label htmlFor="join-code">{t("Join code")}</label>
          <input
            id="join-code"
            value={code}
            maxLength={12}
            placeholder={t("e.g. K7M2QX")}
            autoCapitalize="characters"
            autoComplete="off"
            onChange={(event) => setCode(event.target.value.toUpperCase())}
          />
        </div>
        <button type="submit" className="sheet-button secondary" disabled={busy}>
          {t("Join class")}
        </button>
      </form>
    </div>
  );
}
