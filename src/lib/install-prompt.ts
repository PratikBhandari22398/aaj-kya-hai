// Holds the browser's "install this app" offer so any screen can show an Install button.
// Chrome and Edge fire `beforeinstallprompt`; iPhone Safari never does, so there we explain
// the Share > Add to Home Screen steps instead.
import { useSyncExternalStore } from "react";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let offer: InstallEvent | null = null;
let watching = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

export function watchInstallPrompt(): void {
  if (watching || typeof window === "undefined") return;
  watching = true;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    offer = event as InstallEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    offer = null;
    notify();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useInstallPrompt() {
  const available = useSyncExternalStore(
    subscribe,
    () => offer !== null,
    () => false,
  );
  return {
    available,
    async install() {
      if (!offer) return;
      await offer.prompt();
      await offer.userChoice;
      offer = null;
      notify();
    },
  };
}

/** iPhone or iPad Safari, not yet opened from the home screen. */
export function needsIosInstallSteps(): boolean {
  if (typeof navigator === "undefined") return false;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator && navigator.standalone === true);
  return ios && !standalone;
}
