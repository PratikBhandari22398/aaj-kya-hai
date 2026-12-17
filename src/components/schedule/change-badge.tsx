import type { LectureChange } from "@/data/changes";
import { useT } from "@/lib/i18n";

const labels = { cancelled: "Cancelled", rescheduled: "Rescheduled", substituted: "Substitute" };

export function ChangeBadge({ change }: { change: LectureChange | undefined }) {
  const t = useT();
  if (!change) return null;
  return <span className={`change-badge ${change.kind}`}>{t(labels[change.kind])}</span>;
}
