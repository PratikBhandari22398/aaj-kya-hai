import { Link } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";
import { CalendarPlus, Camera, Plus } from "lucide-react";

export function EmptyState({ editable, onAdd }: { editable: boolean; onAdd: () => void }) {
  const t = useT();
  return (
    <section className="empty-state">
      <span className="empty-icon">
        <CalendarPlus size={34} strokeWidth={1.6} />
      </span>
      <h2>{editable ? t("Your timetable is a blank page.") : t("No lectures here yet.")}</h2>
      <p>
        {editable
          ? t("Add your first lecture and we'll tell you what's next, where to go, and when you're free.")
          : t("Your class admins haven't added any lectures. Check back soon.")}
      </p>
      {editable && (
        <div className="empty-actions">
          <button className="sheet-button empty-button" onClick={onAdd}>
            <Plus size={18} /> {t("Add your first lecture")}
          </button>
          <Link to="/import" className="sheet-button secondary empty-button">
            <Camera size={18} /> {t("Import from photo")}
          </Link>
        </div>
      )}
    </section>
  );
}
