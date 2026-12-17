import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";

export function RouteError({ error, reset }: ErrorComponentProps) {
  const t = useT();
  const router = useRouter();
  console.error(error);
  return (
    <div className="auth-page">
      <section className="auth-card" role="alert">
        <h1>{t("We couldn't load this")}</h1>
        <p className="auth-lead">
          {typeof navigator !== "undefined" && !navigator.onLine
            ? t("You're offline, and this page isn't saved on this device yet. Connect to the internet and try again.")
            : t("Something went wrong on our side. Your timetable is safe. Please try again in a moment.")}
        </p>
        <button
          className="sheet-button auth-submit"
          onClick={() => {
            void router.invalidate();
            reset();
          }}
        >
          {t("Try again")}
        </button>
      </section>
    </div>
  );
}

export function RouteNotFound() {
  const t = useT();
  return (
    <div className="auth-page">
      <section className="auth-card">
        <h1>{t("Nothing here")}</h1>
        <p className="auth-lead">{t("That page doesn't exist.")}</p>
        <Link to="/" className="sheet-button auth-submit">
          {t("Go home")}
        </Link>
      </section>
    </div>
  );
}
