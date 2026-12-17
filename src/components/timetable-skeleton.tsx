import { useT } from "@/lib/i18n";

/** A placeholder shaped like the timetable, shown while it loads. */
export function TimetableSkeleton() {
  const t = useT();
  return (
    <main id="main" className="main-content" data-testid="schedule-loading">
      <div className="skeleton-stack" role="status" aria-busy="true">
        <span className="sr-only">{t("Loading your timetable…")}</span>
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-tabs" />
        <div className="skeleton skeleton-hero" />
        <div className="skeleton skeleton-row" />
        <div className="skeleton skeleton-row" />
        <div className="skeleton skeleton-row" />
      </div>
    </main>
  );
}
