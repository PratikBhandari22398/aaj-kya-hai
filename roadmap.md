# Day 1
- [x] Build sample lecture data, schedule logic, and modular home screen.
- [x] Add accessible lecture details bottom sheet.
- [x] Check status rules, interactions, and mobile/desktop layouts.

# Lecture management
- [x] Save lectures on the device (one swappable data file), replacing the sample data.
- [x] "+" button with add form; edit and delete from the details sheet.
- [x] Validation: end after start, overlap warning; friendly empty state.

# Live home screen
- [x] Device-clock countdown refreshed every 30 seconds, in the local time zone.
- [x] "Ongoing now" card with time remaining.
- [x] "Free" rows for gaps in the timeline.
- [x] "Aaj ke lectures khatam 🎉" with the next day's first lecture.

# Working tabs
- [x] Today / Tomorrow / Week tabs all work, with a lecture count badge on each day.
- [x] Week: Mon–Sun day selector (today highlighted) showing that day's timeline with free gaps.
- [x] Week: compact grid view toggle.

# Import from photo
- [x] Upload a timetable image; read it in the browser with Tesseract.js, with a loading indicator.
- [x] Best-effort parser in its own file (replaceable by an AI vision API later).
- [x] Review screen: editable table beside the image; add/delete rows; Confirm saves.

# Add to Calendar
- [x] Download an .ics file of all lectures as weekly events until a chosen semester end date (Asia/Kolkata).
- [x] Title/location with subject, teacher and room; reminder 5/10/15 minutes before (default 10).
- [x] Download button with Android and iPhone instructions.

# Accounts and shared classes
- [x] Enable Supabase backend; email and Google sign-in.
- [x] Classes with a short join code and shareable link; join by code, read-only for members.
- [x] Creator and approved admins can edit.
- [x] Lectures stored in the database, readable only by class members.
- [x] Move lectures saved on the device into the user's class on first login.

# Schedule changes
- [x] Mark one lecture on one date as Cancelled, Rescheduled (new time/room) or Substituted (different teacher), leaving the weekly timetable unchanged.
- [x] Coloured badge on affected lectures and a home banner such as "1 lecture cancelled today".
- [x] Holiday mode: a date or date range with no lectures.
- [x] Changes by a class admin appear for all members.

# Installable and polished
- [x] Installable app: manifest, icons, today's timetable opens offline, "Install app" prompt.
- [x] Dark mode toggle, following the system setting by default.
- [x] Hindi/English toggle for UI labels.

# Final polish
- [x] Better loading states, error messages and empty states.
- [x] 3-screen onboarding (add timetable, join class, add to calendar).
- [x] Page title, meta description and share image.
- [x] "Share with your class" button that shares the join link via WhatsApp.
- [x] Accessibility check: contrast, tap target sizes, keyboard navigation.

# Verification waiting on publishing
- [ ] Test a real phone installation and reopening today’s saved timetable without internet. The offline worker intentionally does not run in editor previews.
