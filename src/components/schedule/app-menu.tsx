import * as Dialog from "@radix-ui/react-dialog";
import { useT } from "@/lib/i18n";
import { Link } from "@tanstack/react-router";
import { CalendarPlus, Camera, Download, LogOut, PartyPopper, Send, Users, X } from "lucide-react";
import { Preferences } from "@/components/preferences";
import { needsIosInstallSteps, useInstallPrompt } from "@/lib/install-prompt";

/** The header menu: everything that isn't the timetable itself. */
export function AppMenu({
  open,
  className,
  shareUrl,
  editable,
  hasLectures,
  onCalendar,
  onHolidays,
  onSignOut,
  onClose,
}: {
  open: boolean;
  className: string | undefined;
  /** WhatsApp link that invites classmates to the open class. */
  shareUrl: string | undefined;
  editable: boolean;
  hasLectures: boolean;
  onCalendar: () => void;
  onHolidays: () => void;
  onSignOut: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const installer = useInstallPrompt();
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay" />
        <Dialog.Content className="lecture-sheet" onCloseAutoFocus={(event) => {
          event.preventDefault();
          queueMicrotask(() => {
            if (!document.querySelector('[role="dialog"]')) {
              document.getElementById("timetable-menu")?.focus();
            }
          });
        }}>
          <div className="sheet-handle" />
          <Dialog.Close className="sheet-close" aria-label={t("Close menu")}>
            <X size={20} />
          </Dialog.Close>
          <Dialog.Title>{t("Menu")}</Dialog.Title>
          <Dialog.Description>
            {className
              ? t("You're viewing {name}. Times follow this device's clock.", { name: className })
              : t("Create or join a class to get started.")}
          </Dialog.Description>
          <nav className="menu-list" aria-label={t("Menu")}>
            <Link to="/class" onClick={onClose}>
              <Users size={19} /> {t("Class, join code and members")}
            </Link>
            {shareUrl && (
              <a href={shareUrl} target="_blank" rel="noopener noreferrer">
                <Send size={19} /> {t("Share with your class")}
              </a>
            )}
            {className && (
              <button onClick={onHolidays}>
                <PartyPopper size={19} /> {t("Holidays")}
              </button>
            )}
            {hasLectures && (
              <button onClick={onCalendar}>
                <CalendarPlus size={19} /> {t("Add to Calendar")}
              </button>
            )}
            {editable && (
              <Link to="/import" onClick={onClose}>
                <Camera size={19} /> {t("Import from photo")}
              </Link>
            )}
            {installer.available && (
              <button onClick={() => void installer.install()}>
                <Download size={19} /> {t("Install app")}
              </button>
            )}
            <button onClick={onSignOut}>
              <LogOut size={19} /> {t("Sign out")}
            </button>
          </nav>
          {open && needsIosInstallSteps() && (
            <p className="sheet-note install-note">
              {t("To install on iPhone: tap the Share button in Safari, then \"Add to Home Screen\".")}
            </p>
          )}
          <h3 className="weekly-heading">{t("Settings")}</h3>
          <Preferences />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
