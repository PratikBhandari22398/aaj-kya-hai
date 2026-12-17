// Remembers a join code across sign-in (which may leave the page for Google or an email link),
// so a student who opened a class link lands in that class afterwards.
import { normalizeJoinCode } from "@/data/classes";

const KEY = "aaj-kya-hai.pending-join";

export function rememberJoinCode(code: string): void {
  const clean = normalizeJoinCode(code);
  if (clean) window.localStorage.setItem(KEY, clean);
}
export function pendingJoinCode(): string | null {
  return typeof window === "undefined" ? null : window.localStorage.getItem(KEY);
}
export function clearJoinCode(): void {
  window.localStorage.removeItem(KEY);
}
