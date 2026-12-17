# Aaj Kya Hai?

A mobile-first web app for college students to see their daily lecture schedule at a glance.

## Features

- **Live today view**: Next Lecture countdown, Ongoing Now card with time remaining, free gaps between classes, and end-of-day summary with tomorrow's first lecture.
- **Today / Tomorrow / Week tabs**: Mon–Sun selector with lecture counts and a compact weekly grid view toggle.
- **Shared classes**: Create or join a class with a short join code and shareable WhatsApp link; creator and approved admins can edit.
- **Schedule changes & holidays**: Mark one lecture on a specific date as Cancelled, Rescheduled, or Substituted, or configure single-day and multi-day holidays.
- **Photo import (OCR)**: Upload a timetable image and extract lectures in the browser using Tesseract.js with an editable review screen.
- **Calendar export**: Download a recurring `.ics` calendar file (Asia/Kolkata) with configurable reminders.
- **PWA & localization**: Installable offline-ready app with dark mode and English / Hindi UI toggle.

## Development

You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm install
cp .env.example .env
npm run dev
```

Fill `.env` with your Supabase public configuration before running locally. Never commit private secrets or service-role keys.

## Scripts

- `npm run dev` — start the development server
- `npm run build` — build client and server bundles for web production
- `npm run build:mobile` — build the static SPA bundle for Capacitor Android
- `npm run preview` — preview the production build locally
- `npm test` — run unit tests with Vitest
- `npm run lint` — run ESLint

## Android APK Build

```sh
npm run build:mobile
npx cap sync android
cd android && ./gradlew assembleDebug
```

The debug APK is generated at `android/app/build/outputs/apk/debug/app-debug.apk`.
