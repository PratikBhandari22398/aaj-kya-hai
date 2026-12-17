// Shared query definitions so route loaders, screens and saves agree on cache keys.
import { queryOptions } from "@tanstack/react-query";
import { changeStore, holidayStore } from "@/data/changes";
import { classStore } from "@/data/classes";
import { lectureStore } from "@/data/lectures";

const OFFLINE_PREFIX = "aaj-kya-hai.offline.";

/**
 * Keeps the last good answer on the device and hands it back when the device is offline, so
 * the timetable still opens without internet. Online failures still surface as errors.
 */
function withOfflineCopy<T>(key: string, load: () => Promise<T>): () => Promise<T> {
  return async () => {
    // Avoid waiting for a doomed network request when a saved timetable is available.
    if (!navigator.onLine) {
      try {
        const saved = window.localStorage.getItem(OFFLINE_PREFIX + key);
        if (saved) return JSON.parse(saved) as T;
      } catch {
        // A damaged or unavailable device copy must not prevent a fresh read.
      }
    }
    try {
      const data = await load();
      try {
        window.localStorage.setItem(OFFLINE_PREFIX + key, JSON.stringify(data));
      } catch {
        // Storage full or blocked: the app still works online.
      }
      return data;
    } catch (error) {
      try {
        const saved = window.localStorage.getItem(OFFLINE_PREFIX + key);
        if (saved && !navigator.onLine) return JSON.parse(saved) as T;
      } catch {
        // Preserve the original readable error rather than a storage/parsing failure.
      }
      throw error;
    }
  };
}

/** Forget every saved timetable copy, for example when the user signs out. */
export function clearOfflineCopies(): void {
  Object.keys(window.localStorage)
    .filter((key) => key.startsWith(OFFLINE_PREFIX))
    .forEach((key) => window.localStorage.removeItem(key));
}

export const classesQuery = (userId: string) =>
  queryOptions({
    queryKey: ["classes", userId],
    queryFn: withOfflineCopy(`classes.${userId}`, () => classStore.listMine(userId)),
  });

export const membersQuery = (classId: string) =>
  queryOptions({ queryKey: ["members", classId], queryFn: () => classStore.members(classId) });

export const profileNameQuery = (userId: string) =>
  queryOptions({ queryKey: ["profile-name", userId], queryFn: () => classStore.displayName(userId) });

// Timetable data refreshes in the background so an admin's change reaches every member's
// open screen within a minute, and at once when they come back to the app.
const shared = { refetchInterval: 60_000, refetchOnWindowFocus: true } as const;

export const lecturesQuery = (classId: string) =>
  queryOptions({
    queryKey: ["lectures", classId],
    queryFn: withOfflineCopy(`lectures.${classId}`, () => lectureStore.list(classId)),
    ...shared,
  });

export const changesQuery = (classId: string, fromDate: string) =>
  queryOptions({
    queryKey: ["changes", classId, fromDate],
    queryFn: withOfflineCopy(`changes.${classId}`, () => changeStore.list(classId, fromDate)),
    ...shared,
  });

export const holidaysQuery = (classId: string, fromDate: string) =>
  queryOptions({
    queryKey: ["holidays", classId, fromDate],
    queryFn: withOfflineCopy(`holidays.${classId}`, () => holidayStore.list(classId, fromDate)),
    ...shared,
  });
