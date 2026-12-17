## Lecture app architecture
- Data layer = src/data only: lectures.ts (Lecture model, `lectureStore`, one-time move of pre-account device lectures), classes.ts (classes, members, profiles), changes.ts (one-date changes, holidays). They call the Supabase database from the browser; row-level security is the only access control, so UI role checks (`canEdit`) only hide controls.
- Class creation, joining, edit requests and role changes go through SECURITY DEFINER database functions (create_class, join_class, request_admin, set_member_role); never write class_members or classes.join_code directly, so nobody can grant themselves a role.
- Query definitions and cache keys live in src/lib/queries.ts; route loaders prefill them and screens read with useSuspenseQuery. Timetable queries poll every 60 s and on focus so admin changes reach members without realtime.
- Routes: public "/", "/auth", "/reset-password", "/join/$code"; signed-in pages under src/routes/_authenticated (timetable, class, import) behind the client-only gate in route.tsx. The single auth listener is in __root.tsx.
- Weekly rules (status, next/ongoing, free gaps, validation, overlaps) are pure functions in src/lib/schedule.ts; what happens on one calendar date (changes, holidays, banner text) is src/lib/day-schedule.ts. Both have rule tests in src/test. Screens show `DaySchedule`/`DayLecture`, never raw weekly lectures, so a new view gets changes and holidays for free.
- Time comes from src/hooks/use-now.ts and the Date's local getters, so everything follows the device time zone; it is null until the browser has run.
- Tab, selected week day and grid/day mode live in the "/timetable" URL search, not component state.
- Use Radix Dialog for bottom sheets (details, forms, menu, holidays, calendar) to retain focus management, Escape dismissal, and accessible labels.
- Photo import: src/lib/timetable-parser.ts is pure text-to-LectureDraft[] heuristics; src/lib/timetable-ocr.ts is the only file that loads Tesseract.js (dynamic import, browser only) and is the swap point for an AI vision API.
- Calendar export: src/lib/calendar-export.ts builds the .ics text as a pure function and always writes Asia/Kolkata times regardless of the device zone.

- Offline data copies live only in src/lib/queries.ts, are used only without internet, and clear on sign-out; Supabase stays the source of truth.
- The generated PWA worker registers only through src/lib/offline-support.ts, never in dev or embedded previews, to avoid stale previews.
- Theme/language preferences are device-local via src/lib/preferences.ts; UI copy uses English keys and src/lib/hindi.ts translations to keep labels consistent.
- Keep real secrets and service-role keys out of the repository, and keep `.env.example` blank.
