# Aaj Kya Hai? — Smart College Timetable & Daily Lecture Planner

> **Your day, sorted.** A mobile-first web app and native Android APK for college students to track live lectures, share class timetables, handle one-date schedule changes, scan timetables from photos, and export weekly schedules to their phone calendar.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![TanStack Start](https://img.shields.io/badge/TanStack_Start-Fullstack-FF4154)
![Capacitor](https://img.shields.io/badge/Capacitor-Android_APK-119EFF?logo=capacitor&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth_%26_Postgres-3ECF8E?logo=supabase&logoColor=white)

---

## Why Aaj Kya Hai?

College timetables change constantly — a lecture gets cancelled, moved to another room, replaced by a substitute teacher, or a holiday is declared. **Aaj Kya Hai?** keeps one shared, always-current timetable for the entire class so every student knows:
- **What's on right now** (with remaining minutes)
- **What lecture is next** (with live countdown & room number)
- **When you're free** (highlighted gaps between lectures)
- **What changed today** (cancellations, reschedules, substitutions & holidays)

---

## Key Features

- **Live Today View**: Real-time countdown to the next lecture, live "Ongoing Now" status card, completed/upcoming timeline indicators, free-gap cards, and an end-of-day wrap-up showing tomorrow's first class.
- **Today / Tomorrow / Week Views**: Switch between daily timelines, a Mon–Sun day selector with lecture counts, and a compact weekly grid toggle.
- **Shared Classes & Role Control**: Create a class, invite classmates using a short join code or WhatsApp share link, and approve class admins. Row-level security ensures only members can view and only creators/admins can edit.
- **One-Date Changes & Holidays**: Mark a single date as **Cancelled**, **Rescheduled** (new time/room), or **Substituted** (different teacher), or add single/multi-day holidays without modifying the weekly timetable.
- **Photo Timetable Import (OCR + AI Vision)**:
  - **On-device OCR**: Bundled Tesseract.js engine (`public/tesseract/`) with canvas preprocessing and 2D bounding-box grid reconstruction — works offline for horizontal, transposed, and multi-line boxed timetable images.
  - **Optional AI Vision**: Paste a personal Gemini API key (stored locally in the browser) for complex or handwritten timetables.
  - Editable review table beside the original photo before saving.
- **Calendar Export (`.ics`)**: Generate weekly recurring calendar events in `Asia/Kolkata` timezone with customizable reminders (`5 / 10 / 15 min`), supporting both browser download and Android native Share Sheet.
- **Installable PWA & Android APK**: Works offline with cached timetable snapshots, supports **System / Light / Dark** theme, and includes **English / हिंदी** UI localization.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend & Routing | React 19, TypeScript, TanStack Start, TanStack Router, TanStack Query |
| Styling & UI | Tailwind CSS v4, Radix UI Dialog, Lucide Icons |
| Backend & Auth | Supabase (PostgreSQL, Row-Level Security, SECURITY DEFINER RPCs, Auth) |
| OCR & Vision | Tesseract.js v7 (local worker/WASM + 2D grid parser), optional Gemini 2.5 Flash |
| Mobile App | Capacitor 9 Android (`com.aajkyahai.app`) with Filesystem & Share plugins |
| Testing & Tooling | Vitest, Testing Library, Vite 8, ESLint, Prettier, Drizzle ORM schema |

---

## Project Structure

```text
├── android/                  # Capacitor Android native project (Gradle)
├── drizzle/                  # PostgreSQL schema & SQL migrations (RLS + RPCs)
├── public/
│   ├── tesseract/            # Self-hosted Tesseract.js worker, WASM cores & eng data
│   └── manifest.webmanifest  # PWA manifest and app icons
├── src/
│   ├── components/           # Modular UI, dialogs, forms, timeline, grid & review table
│   ├── data/                 # Supabase data layer (lectures, classes, changes, holidays)
│   ├── hooks/                # Live clock, online status & session user hooks
│   ├── integrations/supabase # Browser & server Supabase clients + auth middleware
│   ├── lib/                  # Pure schedule rules, OCR/parser, .ics export, i18n (en/hi)
│   ├── routes/               # File-based TanStack routes (/, /auth, /join/$code, /timetable, /class, /import)
│   └── test/                 # Vitest unit & routing tests
├── capacitor.config.ts       # Capacitor Android configuration
└── vite.config.ts            # Vite + TanStack Start + PWA + mobile SPA build config
```

---

## Getting Started

### Prerequisites

- **Node.js** 20+ and **npm**
- A **Supabase** project (for Auth + PostgreSQL)

### 1. Clone & Install

```sh
git clone https://github.com/PratikBhandari22398/aaj-kya-hai.git
cd aaj-kya-hai
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env` and fill in your Supabase public URL and publishable key:

```sh
cp .env.example .env
```

```env
VITE_SUPABASE_URL="https://your-project.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="your-publishable-key"
VITE_SUPABASE_PROJECT_ID="your-project-id"

SUPABASE_URL="https://your-project.supabase.co"
SUPABASE_PUBLISHABLE_KEY="your-publishable-key"
SUPABASE_PROJECT_ID="your-project-id"
```

> **Note:** Never commit `.env` or service-role keys to version control. `.env` is ignored in `.gitignore`.

### 3. Database Setup

Run the SQL migrations in `drizzle/migrations/` inside your Supabase SQL Editor in order:
1. `drizzle/migrations/0000_accounts_classes_lectures_changes.sql`
2. `drizzle/migrations/0001_index_lecture_changes_lecture.sql`

### 4. Run Locally

```sh
npm run dev
```

Open [http://localhost:8080](http://localhost:8080) in your browser.

---

## Building the Android APK

Requires **JDK 21** and the **Android SDK** (`platform-tools`, `platforms;android-37.0`, `build-tools;37.0.0`).

```sh
npm run build:mobile
npx cap sync android
cd android
./gradlew assembleDebug
```

The debug APK is output to:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

---

## Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start Vite development server on port `8080` |
| `npm run build` | Build production web & SSR bundles (`dist/` / `.output/`) |
| `npm run build:mobile` | Build static SPA bundle (`dist/client/`) for Capacitor Android |
| `npm run preview` | Preview the production build locally |
| `npm test` | Run Vitest unit test suite |
| `npm run lint` | Run ESLint across the codebase |
| `npm run format` | Format files with Prettier |

---

## License

Built for students by [Pratik Bhandari](https://github.com/PratikBhandari22398).
