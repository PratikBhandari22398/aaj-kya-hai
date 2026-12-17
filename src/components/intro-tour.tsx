import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { CalendarPlus, ListPlus, Users, type LucideIcon } from "lucide-react";
import { useT } from "@/lib/i18n";

const SEEN_KEY = "aaj-kya-hai.intro-seen";

export function introSeen(): boolean {
  return typeof window !== "undefined" && window.localStorage.getItem(SEEN_KEY) === "1";
}

const steps: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: ListPlus,
    title: "Add your timetable",
    body: "Tap + to add lectures one by one, or import them all from a photo of your timetable.",
  },
  {
    icon: Users,
    title: "Join your class",
    body: "Share your class code so classmates see the same timetable, or join theirs with a code.",
  },
  {
    icon: CalendarPlus,
    title: "Add to Calendar",
    body: "Send every lecture to your phone's calendar and get a reminder before each one.",
  },
];

/** A three-screen welcome shown once on this device. */
export function IntroTour({ onDone }: { onDone: () => void }) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const step = steps[index] ?? steps[0];
  const last = index === steps.length - 1;

  function finish() {
    window.localStorage.setItem(SEEN_KEY, "1");
    onDone();
  }
  if (!step) return null;
  const Icon = step.icon;

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) finish();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay" />
        <Dialog.Content className="lecture-sheet intro-tour">
          <div className="sheet-handle" />
          <span className="empty-icon">
            <Icon size={34} strokeWidth={1.6} />
          </span>
          <p className="eyebrow sheet-eyebrow" aria-live="polite">
            {t("STEP {current} OF {total}", { current: index + 1, total: steps.length })}
          </p>
          <Dialog.Title>{t(step.title)}</Dialog.Title>
          <Dialog.Description>{t(step.body)}</Dialog.Description>
          <div className="intro-dots" aria-hidden="true">
            {steps.map((item, position) => (
              <span key={item.title} className={position === index ? "is-current" : ""} />
            ))}
          </div>
          <div className="sheet-actions">
            {index > 0 ? (
              <button className="sheet-button secondary" onClick={() => setIndex(index - 1)}>
                {t("Back")}
              </button>
            ) : (
              <button className="sheet-button secondary" onClick={finish}>
                {t("Skip")}
              </button>
            )}
            <button className="sheet-button" onClick={() => (last ? finish() : setIndex(index + 1))}>
              {last ? t("Get started") : t("Next")}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
